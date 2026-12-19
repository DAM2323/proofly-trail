import "server-only";
import { computeReport, suggestImprovements, type Report, type Suggestion } from "@proofly/engine";
import { coachMessage, DOC_KINDS, extractDocument, ExtractionError, type CoachOutput, type DocKind } from "@proofly/extract";
import { documentsWithData, LUCIA } from "@proofly/demo-data";
import type { Repo, StoredReport, User } from "@proofly/store";
import type { Locale } from "@/i18n/config";
import { suggestionText } from "@/i18n/report-text";
import { DOC_KIND_LABEL } from "@/lib/fields";
import { toSpanish } from "./errors-es";
import { getProvider, getRepo } from "./context";
import { serverEnv } from "./env";

/** Upload cap per person, to protect the free AI quota. */
export const MAX_DOCUMENTS_PER_USER = 12;

export class UserError extends Error {
  constructor(
    message: string,
    readonly status = 400,
  ) {
    super(message);
    this.name = "UserError";
  }
}

export const isDocKind = (k: unknown): k is DocKind => typeof k === "string" && (DOC_KINDS as readonly string[]).includes(k);

/** Report date: fixed for synthetic demo users so the demo is reproducible, today otherwise. */
export function asOfFor(user: User): string {
  return user.isSynthetic ? LUCIA.asOf : new Date().toISOString().slice(0, 10);
}

export async function requireUser(repo: Repo, userId: string | null): Promise<User> {
  const user = userId ? await repo.getUser(userId) : null;
  if (!user) throw new UserError("Your session has expired. Start the demo again.", 401);
  return user;
}

/**
 * Documents left out of a fresh sandbox when AI is available, so the visitor can
 * add them by uploading the matching synthetic sample images and see AI extraction work.
 */
export const SAMPLE_DOC_IDS = ["doc-electricity", "doc-phone"];

/** Creates a fresh, isolated demo account seeded with the synthetic persona's documents and a first report. */
export async function startDemo(): Promise<User> {
  const repo = await getRepo();
  const user = await repo.createUser({ fullName: LUCIA.displayName, country: LUCIA.country, isSynthetic: true });
  const leaveOut = serverEnv().aiConfigured ? SAMPLE_DOC_IDS : [];
  for (const d of documentsWithData(LUCIA).filter((x) => !leaveOut.includes(x.id))) {
    await repo.addDocument(user.id, {
      kind: d.kind,
      title: `${d.title} (${d.period})`,
      status: "extracted",
      isSynthetic: true,
      extraction: { source: "synthetic demo persona", persona: LUCIA.id },
      currency: LUCIA.currency,
      transactions: d.transactions,
      bills: d.billPayments,
    });
  }
  await repo.audit({ actor: `user:${user.id}`, action: "demo.started", userId: user.id });
  await regenerateReport(repo, user);
  return user;
}

export async function regenerateReport(repo: Repo, user: User): Promise<StoredReport> {
  const input = await repo.engineInput(user.id, asOfFor(user));
  const report = computeReport(input);
  const stored = await repo.saveReport(user.id, report, await repo.mainCurrency(user.id));
  await repo.audit({ actor: `user:${user.id}`, action: "report.created", userId: user.id, targetId: stored.id, detail: { version: stored.version } });
  return stored;
}

/** Reads one uploaded document with the AI provider, stores the validated, sanitised rows, and refreshes the report. */
export async function ingestDocument(user: User, file: File, kind: DocKind): Promise<{ documentId: string; warnings: string[] }> {
  const repo = await getRepo();
  const docs = await repo.listDocuments(user.id);
  if (docs.length >= MAX_DOCUMENTS_PER_USER) throw new UserError(`You can upload up to ${MAX_DOCUMENTS_PER_USER} documents.`);

  const provider = getProvider();
  const base64 = Buffer.from(await file.arrayBuffer()).toString("base64");
  const title = `${DOC_KIND_LABEL[kind] ?? kind} (uploaded ${new Date().toISOString().slice(0, 10)})`;
  try {
    const result = await extractDocument(provider, { mimeType: file.type, base64, kindHint: kind }, { hashSecret: serverEnv().hashSecret });
    const existing = docs.some((d) => d.status === "extracted") ? await repo.mainCurrency(user.id) : null;
    if (existing && result.currency !== existing && result.transactions.length + result.bills.length > 0) {
      throw new ExtractionError(`This document is in ${result.currency} but your file is in ${existing}; mixing currencies is not supported yet`);
    }
    const documentId = await repo.addDocument(user.id, {
      kind: result.documentKind,
      title,
      status: "extracted",
      isSynthetic: user.isSynthetic,
      // Free-text model notes are never stored: they could contain the account holder's name.
      extraction: { ...result, notes: [] },
      currency: result.currency,
      transactions: result.transactions.map((t) => ({
        occurredOn: t.date,
        amount: t.amount,
        direction: t.direction,
        category: t.category,
        counterpartyHash: t.counterpartyHash,
        label: t.label,
      })),
      bills: result.bills,
    });
    await repo.audit({ actor: `user:${user.id}`, action: "document.extracted", userId: user.id, targetId: documentId, detail: { provider: result.provider, model: result.model } });
    await regenerateReport(repo, user);
    return { documentId, warnings: [...result.warnings, ...result.notes] };
  } catch (err) {
    if (err instanceof ExtractionError) {
      await repo.addDocument(user.id, { kind, title, status: "failed", isSynthetic: user.isSynthetic, errorMessage: err.message });
      throw new UserError(`${err.message}. Nothing from this file was used.`, 422);
    }
    throw err;
  }
}

export interface CoachResult {
  suggestions: Suggestion[];
  ai: (CoachOutput & { provider: string; model: string }) | null;
  aiError: string | null;
}

/** Deterministic suggestions from the engine, plus the AI explainer's plain-language version when available. */
export async function coach(repo: Repo, user: User, stored: StoredReport, locale: Locale = "en"): Promise<CoachResult> {
  const input = await repo.engineInput(user.id, stored.report.asOf);
  const suggestions = suggestImprovements(input, stored.report);
  const r: Report = stored.report;
  try {
    const ai = await coachMessage(getProvider(), {
      currency: stored.currency,
      monthlyIncome: r.monthlyIncome,
      incomeStabilityPct: Math.round(r.incomeStability * 100),
      onTimePct: r.paymentCompliance === null ? null : Math.round(r.paymentCompliance * 100),
      monthlyObligations: r.monthlyObligations,
      affordableQuota: r.affordableQuota,
      monthsAnalysed: r.monthly.length,
      flags: r.flags,
      // The model rephrases the suggestions in the page language, so it gets them already in that language.
      suggestions: suggestions.map((s) => ({ ...suggestionText(s, r, locale), quotaNow: s.quotaNow, quotaIf: s.quotaIf })),
    }, locale);
    await repo.audit({ actor: `user:${user.id}`, action: "coach.generated", userId: user.id, targetId: stored.id, detail: { provider: ai.provider, model: ai.model } });
    return { suggestions, ai, aiError: null };
  } catch (err) {
    const message = err instanceof Error ? err.message : "The AI explainer is unavailable.";
    return { suggestions, ai: null, aiError: locale === "es" ? toSpanish(message) : message };
  }
}
