import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { Disclaimer } from "@/components/disclaimer";
import { LenderDecision } from "@/components/lender-decision";
import { ReportView } from "@/components/report-view";
import { SiteHeader } from "@/components/site-header";
import { getT } from "@/i18n/server";
import { dateTime, money } from "@/lib/format";
import { getRepo } from "@/server/context";
import { currentUserId } from "@/server/session";
import { hashToken } from "@/server/tokens";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getT();
  return { title: t.meta.lenderTitle, robots: { index: false, follow: false } };
}

export default async function LenderPage({ params }: PageProps<"/[lang]/l/[token]">) {
  const { t } = await getT();
  return (
    <main>
      <SiteHeader>
        <span className="hidden rounded-full bg-inverse px-3 py-1 text-xs font-medium text-on-inverse sm:inline">{t.lender.badge}</span>
      </SiteHeader>
      <Suspense
        fallback={
          <p className="mx-auto max-w-6xl px-5 py-16 text-sm text-muted sm:px-8" role="status">
            {t.lender.opening}
          </p>
        }
      >
        <SharedReport params={params} />
      </Suspense>
    </main>
  );
}

async function SharedReport({ params }: { params: PageProps<"/[lang]/l/[token]">["params"] }) {
  const { token } = await params;
  await connection(); // the database driver reads the clock; render strictly at request time
  const { t, locale } = await getT();
  const repo = await getRepo();
  const share = await repo.resolveShare(hashToken(token));
  if (!share) {
    return (
      <div className="mx-auto max-w-xl px-5 py-24 text-center">
        <h1 className="text-3xl font-bold tracking-[-0.03em]">{t.lender.invalid}</h1>
        <p className="mt-3 text-muted">{t.lender.invalidBody}</p>
      </div>
    );
  }
  const { stored, lender } = share;
  await repo.audit({ actor: `lender:${lender.id}`, action: "report.viewed", userId: stored.userId, targetId: stored.id, detail: { lender: lender.name } });
  const [appeals, decisions, owner, viewer] = await Promise.all([
    repo.listAppeals(stored.id),
    repo.listRequestsForShare(share.shareId),
    repo.getUser(stored.userId),
    currentUserId(),
  ]);
  // In the sandbox the visitor plays both sides; only the report's owner gets a way back.
  const ownerIsViewer = viewer === stored.userId;
  const openAppeals = appeals.filter((a) => a.status === "open");

  return (
    <div className="mx-auto max-w-6xl space-y-12 px-5 py-10 sm:px-8">
      {owner?.isSynthetic && (
        <div
          className="flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-inverse p-5 text-on-inverse sm:p-6 dark:border dark:border-line dark:bg-raised dark:text-ink"
          role="note"
        >
          <div className="flex gap-4">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-trail text-white" aria-hidden>
              <svg viewBox="0 0 20 20" className="h-5 w-5">
                <path
                  d="M3 8.5L10 4l7 4.5M5 9v6M10 9v6M15 9v6M3 16.5h14"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.6"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </span>
            <div className="max-w-[70ch] text-sm leading-relaxed">
              <p className="text-base font-semibold">{t.lender.role.title}</p>
              <p className="mt-1 opacity-80">{t.lender.role.body(lender.name)}</p>
            </div>
          </div>
          {ownerIsViewer && (
            <a
              href={`/${locale}/app?tab=share`}
              className="rounded-full border border-current/30 px-4 py-2 text-sm font-semibold transition-colors hover:bg-white/10"
            >
              {t.lender.role.back}
            </a>
          )}
        </div>
      )}
      <div>
        <p className="text-sm text-muted">
          {t.lender.sharedWith} <span className="font-medium text-ink">{lender.name}</span>, {t.lender.expires(dateTime(share.expiresAt, locale))}
        </p>
        <h1 className="mt-2 text-4xl font-bold tracking-[-0.04em]">{t.lender.title(stored.version)}</h1>
        <p className="mt-3 max-w-[72ch] text-sm leading-relaxed text-muted">
          {t.lender.computed(dateTime(stored.createdAt, locale), stored.report.engineVersion)}
          {owner?.isSynthetic && t.lender.syntheticNote}
          {t.lender.privacyNote}
        </p>
      </div>

      {openAppeals.length > 0 && (
        <div className="rounded-2xl border border-warn/40 bg-warn-bg p-5 sm:p-6" role="note">
          <h2 className="font-semibold text-warn">{t.lender.disputes(openAppeals.length)}</h2>
          <ul className="mt-2 space-y-2 text-sm">
            {openAppeals.map((a) => (
              <li key={a.id}>
                <span className="font-medium">{t.fields[a.field] ?? a.field}:</span> {a.explanation}
              </li>
            ))}
          </ul>
        </div>
      )}

      <ReportView report={stored.report} currency={stored.currency} />

      <section data-reveal className="rounded-[24px] border border-line bg-surface p-6 sm:p-8">
        <h2 className="text-2xl font-bold tracking-[-0.025em]">{t.lender.decideTitle}</h2>
        <p className="mb-7 mt-1.5 max-w-[72ch] text-sm text-muted">{t.lender.decideIntro}</p>
        <LenderDecision token={token} affordableQuota={stored.report.affordableQuota} currency={stored.currency} />
      </section>

      {decisions.length > 0 && (
        <section data-reveal>
          <h2 className="mb-4 text-xl font-bold tracking-[-0.02em]">{t.lender.yourDecisions}</h2>
          <ul className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-surface text-sm">
            {decisions.map((d) => (
              <li key={d.id} className="px-5 py-3.5">
                <span className="font-medium">{t.status[d.status] ?? d.status}</span>
                <span className="tabular text-ink/75">
                  {": "}
                  {money(d.amount, stored.currency, locale)}, {t.lender.monthsShort(d.termMonths)}, {d.annualRate}%
                </span>
                {d.decisionNote && <p className="text-ink/75">&ldquo;{d.decisionNote}&rdquo;</p>}
              </li>
            ))}
          </ul>
        </section>
      )}
      <Disclaimer />
    </div>
  );
}
