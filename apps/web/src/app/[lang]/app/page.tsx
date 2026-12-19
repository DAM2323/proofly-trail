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
import { SyntheticBadge } from "@/components/synthetic-badge";
import { docTitle, suggestionText } from "@/i18n/report-text";
import { getT } from "@/i18n/server";
import { dateTime, money } from "@/lib/format";
import { getRepo } from "@/server/context";
import { sandboxEnabled } from "@/server/deployment";
import { serverEnv } from "@/server/env";
import { MAX_DOCUMENTS_PER_USER } from "@/server/services";
import { currentUserId } from "@/server/session";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getT();
  return { title: t.meta.appTitle };
}

export default async function AppPage() {
  const { t } = await getT();
  return (
    <main>
      <SiteHeader />
      <nav className="sticky top-[57px] z-20 border-b border-line bg-paper/90 backdrop-blur-md print:hidden" aria-label={t.app.myReport}>
        <div className="mx-auto flex max-w-6xl gap-1 overflow-x-auto px-5 py-2 sm:px-8">
          {t.app.nav.map(([id, label]) => (
            <a key={id} href={`#${id}`} className="shrink-0 rounded-full px-3 py-1.5 text-sm text-muted transition-colors hover:bg-raised hover:text-ink">
              {label}
            </a>
          ))}
        </div>
      </nav>
      <Suspense fallback={<Loading text={t.app.loading} />}>
        <Dashboard />
      </Suspense>
    </main>
  );
}

function Loading({ text }: { text: string }) {
  return (
    <div className="mx-auto flex max-w-6xl items-center gap-3 px-5 py-16 text-sm text-muted sm:px-8" role="status">
      <span className="h-4 w-4 animate-spin rounded-full border-2 border-trail border-t-transparent" />
      {text}
    </div>
  );
}

async function Dashboard() {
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
            <Link href={`/${locale}/demo`} className="rounded-full bg-inverse px-6 py-3.5 text-sm font-semibold text-on-inverse">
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

  return (
    <div className="mx-auto max-w-6xl space-y-16 px-5 py-10 sm:px-8">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          {user.isSynthetic && <SyntheticBadge />}
          <h1 className="mt-3 text-4xl font-bold tracking-[-0.04em]">{name}</h1>
          <p className="mt-2 max-w-[68ch] text-sm leading-relaxed text-muted print:hidden">
            {user.isSynthetic ? t.app.sandboxNote : t.app.ownFile}
            {!env.persistent && t.app.memoryNote}
          </p>
        </div>
        <div className="flex gap-2 print:hidden">
          <PrintButton />
          <form action="/api/logout" method="post">
            <button className="rounded-full border border-line bg-surface px-4 py-2 text-sm font-medium transition-colors hover:border-ink">{t.app.leave}</button>
          </form>
        </div>
      </div>

      <Section id="report" title={t.app.reportTitle} printable intro={stored ? t.app.reportIntro(stored.version, dateTime(stored.createdAt, locale)) : undefined}>
        {stored ? <ReportView report={stored.report} currency={currency} /> : <p className="text-muted">{t.app.noDocs}</p>}
      </Section>

      {stored && (
        <Section id="simulate" title={t.app.simulateTitle} intro={t.app.simulateIntro}>
          <div className="rounded-[24px] border border-line bg-surface p-6 sm:p-8">
            <LoanSimulator affordableQuota={stored.report.affordableQuota} currency={currency} />
          </div>
        </Section>
      )}

      {stored && (
        <Section id="improve" title={t.app.improveTitle} intro={t.app.improveIntro}>
          <CoachPanel
            suggestions={suggestions.map((s) => ({ id: s.id, ...suggestionText(s, stored.report, locale), quotaNow: s.quotaNow, quotaIf: s.quotaIf }))}
            currency={currency}
            aiConfigured={env.aiConfigured}
          />
        </Section>
      )}

      <Section id="documents" title={t.app.documentsTitle} intro={t.app.documentsIntro}>
        <DocumentsPanel
          docs={docs.map(({ id, kind, title, status, isSynthetic, errorMessage, transactionCount, billCount }) => ({
            id,
            kind,
            title: docTitle(title, kind, locale),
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

      {stored && (
        <Section id="share" title={t.app.shareTitle} intro={t.app.shareIntro}>
          <SharePanel
            reportId={stored.id}
            lenders={lenders.map(({ id, name }) => ({ id, name }))}
            shares={shares.map((s) => ({ id: s.id, lenderName: s.lender.name, reportVersion: s.reportVersion, expiresAt: s.expiresAt, revokedAt: s.revokedAt, active: s.active }))}
          />
        </Section>
      )}

      <Section id="decisions" title={t.app.decisionsTitle} intro={t.app.decisionsIntro}>
        {requests.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-line bg-surface p-5 text-sm text-muted">{t.app.noDecisions}</p>
        ) : (
          <ul className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-surface text-sm">
            {requests.map((r) => (
              <li key={r.id} className="flex flex-wrap items-start justify-between gap-3 px-5 py-4">
                <div>
                  <p className="font-medium">{r.lender.name}</p>
                  <p className="tabular mt-0.5 text-ink/75">{t.app.decisionTerms(money(r.amount, currency, locale), r.termMonths, r.annualRate ?? 0)}</p>
                  {r.decisionNote && <p className="mt-1 text-ink/75">&ldquo;{r.decisionNote}&rdquo;</p>}
                </div>
                <span
                  className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${r.status === "approved" ? "bg-mint text-trail-dark" : "bg-warn-bg text-warn"}`}
                >
                  {t.status[r.status] ?? r.status}
                </span>
              </li>
            ))}
          </ul>
        )}
      </Section>

      {stored && (
        <Section id="disputes" title={t.app.disputesTitle} intro={t.app.disputesIntro}>
          <AppealPanel reportId={stored.id} appeals={appeals.map(({ id, field, explanation, status, createdAt }) => ({ id, field, explanation, status, createdAt }))} />
        </Section>
      )}

      <Section id="activity" title={t.app.activityTitle} intro={t.app.activityIntro}>
        {/* A vertical trail of events, newest first. */}
        <ol className="relative space-y-4 border-l-2 border-dotted border-trail/50 pl-6">
          {audit.map((a, i) => (
            <li key={i} className="relative text-sm">
              <span className="absolute -left-[31px] top-1 h-3 w-3 rounded-full border-2 border-trail bg-paper" aria-hidden />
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
    </div>
  );
}
