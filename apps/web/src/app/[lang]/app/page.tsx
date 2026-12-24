import { suggestImprovements } from "@proofly/engine";
import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { AppealPanel } from "@/components/app/appeal-panel";
import { CoachPanel } from "@/components/app/coach-panel";
import { DocumentsPanel } from "@/components/app/documents-panel";
import { PrintButton } from "@/components/app/misc";
import { Section } from "@/components/app/section";
import { SharePanel } from "@/components/app/share-panel";
import { LoanSimulator } from "@/components/loan-simulator";
import { ReportView } from "@/components/report-view";
import { SiteHeader } from "@/components/site-header";
import { StartDemoButton } from "@/components/start-demo";
import { DemoViewBar } from "@/components/demo-view-bar";
import { SyntheticBadge } from "@/components/synthetic-badge";
import { docTitle, suggestionText } from "@/i18n/report-text";
import { getT } from "@/i18n/server";
import { dateTime, money } from "@/lib/format";
import { getRepo } from "@/server/context";
import { sandboxEnabled } from "@/server/deployment";
import { serverEnv } from "@/server/env";
import { MAX_DOCUMENTS_PER_USER } from "@/server/services";
import { currentUserId } from "@/server/session";

/** The synthetic image each of Lucía's seeded documents was drawn as (scripts/make_samples.py). */
function seededPreview(title: string): string | null {
  const map: [string, string][] = [
    ["Digital wallet statement", "wallet-statement"],
    ["Rent receipts", "rent-receipts"],
    ["Water bills", "water-history"],
    ["Electricity bills", "electricity-photo"],
    ["Phone bills", "phone-photo"],
  ];
  const hit = map.find(([prefix]) => title.startsWith(prefix));
  return hit ? `/samples/synthetic-${hit[1]}-2026.${hit[1].endsWith("photo") ? "jpg" : "png"}` : null;
}

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getT();
  return { title: t.meta.appTitle };
}

const TABS = ["report", "documents", "share", "history"] as const;
type Tab = (typeof TABS)[number];

export default async function AppPage({ searchParams }: PageProps<"/[lang]/app">) {
  const { t } = await getT();
  return (
    <main>
      <SiteHeader />
      <Suspense fallback={<Loading text={t.app.loading} />}>
        <Dashboard searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

function Loading({ text }: { text: string }) {
  return (
    <div className="mx-auto flex max-w-6xl items-center gap-3 px-5 py-16 text-sm text-muted sm:px-8" role="status">
      <span className="h-4 w-4 animate-spin rounded-full border-2 border-ink border-t-transparent" />
      {text}
    </div>
  );
}

async function Dashboard({ searchParams }: { searchParams: PageProps<"/[lang]/app">["searchParams"] }) {
  const userId = await currentUserId(); // reads cookies first, so nothing below runs at build time
  await connection(); // the database driver reads the clock; render strictly at request time
  const { t, locale } = await getT();
  const repo = await getRepo();
  const user = userId ? await repo.getUser(userId) : null;
  if (!user) {
    const sandbox = sandboxEnabled();
    return (
      <div className="mx-auto max-w-xl px-5 py-24 text-center">
        <h1 className="text-3xl font-bold tracking-[-0.03em]">{t.app.noReport}</h1>
        <p className="mt-3 text-muted">{sandbox ? t.app.noReportBody : t.cta.sandboxOffline}</p>
        <div className="mt-7 flex justify-center">
          {sandbox ? (
            <StartDemoButton />
          ) : (
            <Link
              href={`/${locale}/demo`}
              className="rounded bg-inverse min-h-12 inline-flex items-center justify-center px-6 py-3 text-sm font-semibold text-on-inverse"
            >
              {t.cta.seeDemo}
            </Link>
          )}
        </div>
      </div>
    );
  }

  const [docs, stored, lenders, shares, requests, appeals, audit] = await Promise.all([
    repo.listDocuments(user.id),
    repo.latestReport(user.id),
    repo.listLenders(),
    repo.listShares(user.id),
    repo.listRequestsForUser(user.id),
    repo.listAppealsForUser(user.id),
    repo.listAudit(user.id, 30),
  ]);
  const env = serverEnv();
  const currency = stored?.currency ?? "PEN";
  const suggestions = stored ? suggestImprovements(await repo.engineInput(user.id, stored.report.asOf), stored.report) : [];
  const name = user.isSynthetic ? t.persona.displayName : (user.fullName ?? t.app.myReport);
  const requested = (await searchParams).tab;
  const tab: Tab = TABS.includes(requested as Tab) ? (requested as Tab) : "report";
  const href = (to: Tab) => `/${locale}/app${to === "report" ? "" : `?tab=${to}`}`;
  // The guide's steps are ticked from what the person has actually done.
  const done = [Boolean(stored), shares.length > 0, requests.length > 0];
  const current = done.indexOf(false);
  const stepTab: Tab[] = ["report", "share", "share"];

  return (
    <>
      {user.isSynthetic && <DemoViewBar side="person" ownerId={user.id} />}
      <div className="mx-auto max-w-6xl px-5 pb-28 pt-8 sm:px-8 sm:pb-8">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            {user.isSynthetic && <SyntheticBadge />}
            <h1 className="mt-3 text-3xl font-semibold tracking-[-0.03em] sm:text-4xl">{name}</h1>
            <p className="mt-2 max-w-[68ch] text-sm leading-relaxed text-muted print:hidden">
              {user.isSynthetic ? t.app.sandboxNote : t.app.ownFile}
              {!env.persistent && t.app.memoryNote}
            </p>
          </div>
          <div className="flex flex-wrap gap-2 print:hidden">
            <PrintButton />
            <form action="/api/logout" method="post">
              <button className="inline-flex min-h-12 items-center justify-center rounded border-[1.5px] border-ink/60 bg-surface px-4 py-2.5 text-sm font-medium transition-colors hover:border-ink">
                {t.app.leave}
              </button>
            </form>
          </div>
        </div>

        {/* Three steps tell a first-time visitor what to do; each opens the tab where it happens. */}
        <ol data-tour="guide" className="mt-6 grid gap-2 sm:grid-cols-3 sm:gap-3 print:hidden" aria-label={t.app.guide.title}>
          {t.app.guide.steps.map((step, i) => {
            const isDone = done[i];
            const isNow = i === current;
            return (
              <li key={step.title}>
                <Link
                  href={href(stepTab[i]!)}
                  scroll={false}
                  className={`group flex h-full items-center gap-3 rounded-2xl border px-4 py-3 sm:items-start sm:p-4 transition-[transform,border-color] duration-300 hover:-translate-y-0.5 ${
                    isNow ? "border-ink border-[1.5px] bg-surface" : "border-line bg-surface hover:border-ink/30"
                  }`}
                >
                  <span
                    className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-sm font-bold ${
                      isDone ? "bg-trail text-on-trail" : isNow ? "border-2 border-ink text-ink" : "border-2 border-line text-muted"
                    }`}
                    aria-hidden
                  >
                    {isDone ? "✓" : i + 1}
                  </span>
                  <span>
                    <span className="block font-semibold leading-snug">{step.title}</span>
                    <span className="mt-0.5 hidden text-sm leading-snug text-muted sm:block">{step.body}</span>
                    {isDone && <span className="sr-only"> ({t.app.guide.done})</span>}
                  </span>
                </Link>
              </li>
            );
          })}
        </ol>

        <nav
          data-tour="tabs"
          className="sticky top-[57px] z-20 -mx-5 mt-8 border-b border-line bg-paper/90 px-5 backdrop-blur-md sm:-mx-8 sm:px-8 print:hidden"
          aria-label={t.app.myReport}
        >
          <div className="flex gap-1 overflow-x-auto">
            {TABS.map((id) => (
              <Link
                key={id}
                href={href(id)}
                scroll={false}
                aria-current={tab === id ? "page" : undefined}
                className={`relative shrink-0 px-3 py-3 text-sm font-medium transition-colors ${
                  tab === id ? "text-ink after:absolute after:inset-x-3 after:bottom-0 after:h-[3px] after:bg-ink" : "text-muted hover:text-ink"
                }`}
              >
                {t.app.tabs[id]}
              </Link>
            ))}
          </div>
        </nav>

        <div className="mt-10 space-y-16">
          {tab === "report" && (
            <>
              {/* The most frequent next step stays under the thumb on a phone. */}
              {stored && (
                <div className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-paper/95 px-4 pb-[max(12px,env(safe-area-inset-bottom))] pt-3 backdrop-blur sm:hidden print:hidden">
                  <Link
                    href={href("share")}
                    scroll={false}
                    className="flex min-h-12 w-full items-center justify-center rounded bg-inverse px-5 text-base font-semibold text-on-inverse"
                  >
                    {t.app.shareCta}
                  </Link>
                </div>
              )}
              <Section
                id="report"
                title={t.app.reportTitle}
                printable
                intro={stored ? t.app.reportIntro(stored.version, dateTime(stored.createdAt, locale)) : undefined}
              >
                {stored ? <ReportView report={stored.report} currency={currency} collapseMonthly /> : <p className="text-muted">{t.app.noDocs}</p>}
              </Section>

              {stored && (
                <Section id="improve" tour="improve" title={t.app.improveTitle} intro={t.app.improveIntro}>
                  <CoachPanel
                    suggestions={suggestions.map((s) => ({
                      id: s.id,
                      ...suggestionText(s, stored.report, locale),
                      quotaNow: s.quotaNow,
                      quotaIf: s.quotaIf,
                    }))}
                    currency={currency}
                    aiConfigured={env.aiConfigured}
                  />
                </Section>
              )}
            </>
          )}

          {tab === "documents" && (
            <Section id="documents" tour="documents" title={t.app.documentsTitle} intro={t.app.documentsIntro}>
              <DocumentsPanel
                docs={docs.map(({ id, kind, title, status, isSynthetic, errorMessage, transactionCount, billCount }) => ({
                  id,
                  kind,
                  title: docTitle(title, kind, locale),
                  // Only the persona's seeded documents have a picture; uploaded originals are never kept.
                  preview: isSynthetic ? seededPreview(title) : null,
                  status,
                  isSynthetic,
                  errorMessage,
                  transactionCount,
                  billCount,
                }))}
                aiConfigured={env.aiConfigured}
                maxDocs={MAX_DOCUMENTS_PER_USER}
              />
            </Section>
          )}

          {tab === "share" && (
            <>
              {stored && (
                <Section id="share" tour="share" title={t.app.shareTitle} intro={t.app.shareIntro}>
                  <SharePanel
                    ownerId={user.id}
                    reportId={stored.id}
                    lenders={lenders.map(({ id, name }) => ({ id, name }))}
                    shares={shares.map((s) => ({
                      id: s.id,
                      lenderName: s.lender.name,
                      reportVersion: s.reportVersion,
                      expiresAt: s.expiresAt,
                      revokedAt: s.revokedAt,
                      active: s.active,
                    }))}
                  />
                </Section>
              )}

              <Section id="decisions" tour="decisions" title={t.app.decisionsTitle} intro={t.app.decisionsIntro}>
                {requests.length === 0 ? (
                  <p className="rule rounded border-[1.5px] bg-surface p-5 text-sm text-muted">{t.app.noDecisions}</p>
                ) : (
                  <ul className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-surface text-sm">
                    {requests.map((r) => (
                      <li key={r.id} className="flex flex-wrap items-start justify-between gap-3 px-5 py-4">
                        <div>
                          <p className="font-medium">{r.lender.name}</p>
                          <p className="tabular mt-0.5 text-ink/75">
                            {t.app.decisionTerms(money(r.amount, currency, locale), r.termMonths, r.annualRate ?? 0)}
                          </p>
                          {r.decisionNote && <p className="mt-1 text-ink/75">&ldquo;{r.decisionNote}&rdquo;</p>}
                        </div>
                        <span
                          className={`rounded-sm px-2 py-0.5 text-xs font-semibold ${r.status === "approved" ? "bg-mint text-trail-dark" : "bg-warn-bg text-warn"}`}
                        >
                          {t.status[r.status] ?? r.status}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </Section>
              {stored && (
                <Section id="simulate" title={t.app.simulateTitle} intro={t.app.simulateIntro}>
                  <div className="rounded-2xl border border-line bg-surface p-6 sm:p-8">
                    <LoanSimulator affordableQuota={stored.report.affordableQuota} currency={currency} />
                  </div>
                </Section>
              )}
            </>
          )}

          {tab === "history" && (
            <>
              {stored && (
                <Section id="disputes" tour="disputes" title={t.app.disputesTitle} intro={t.app.disputesIntro}>
                  <AppealPanel
                    reportId={stored.id}
                    appeals={appeals.map(({ id, field, explanation, status, createdAt }) => ({
                      id,
                      field,
                      explanation,
                      status,
                      createdAt,
                    }))}
                  />
                </Section>
              )}

              <Section id="activity" tour="activity" title={t.app.activityTitle} intro={t.app.activityIntro}>
                {/* A vertical trail of events, newest first. */}
                <ol className="relative space-y-4 rule border-l-2 pl-6">
                  {audit.map((a, i) => (
                    <li key={i} className="relative text-sm">
                      <span className="absolute -left-[31px] top-1 h-3 w-3 rounded-full border-2 border-ink bg-paper" aria-hidden />
                      <p>
                        {t.app.actions[a.action] ?? a.action}
                        {a.detail && typeof a.detail === "object" && "lender" in a.detail ? (
                          <span className="text-muted"> ({String((a.detail as { lender: string }).lender)})</span>
                        ) : null}
                      </p>
                      <p className="text-xs text-muted">{dateTime(a.at, locale)}</p>
                    </li>
                  ))}
                </ol>
              </Section>
            </>
          )}
        </div>
      </div>
    </>
  );
}
