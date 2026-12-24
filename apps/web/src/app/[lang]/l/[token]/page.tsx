import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { Disclaimer } from "@/components/disclaimer";
import { LenderDecision } from "@/components/lender-decision";
import { DemoViewBar } from "@/components/demo-view-bar";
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
        <span className="hidden rounded-full bg-lender px-3 py-1 text-xs font-medium text-on-lender sm:inline">{t.lender.badge}</span>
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
  await repo.audit({
    actor: `lender:${lender.id}`,
    action: "report.viewed",
    userId: stored.userId,
    targetId: stored.id,
    detail: { lender: lender.name },
  });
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
    <>
      {owner?.isSynthetic && <DemoViewBar side="lender" lenderName={lender.name} personHref={ownerIsViewer ? `/${locale}/app?tab=share` : null} />}
      {/* The lender works on the blue carbon copy of the person's receipt. */}
      <div className="carbon">
        <div className="mx-auto max-w-6xl space-y-10 px-5 py-8 sm:px-8 sm:py-10">
          <div>
            <span className="stamp-mark -rotate-2 mb-4">{t.lender.copy}</span>
            <p className="text-sm text-muted">
              {t.lender.sharedWith} <span className="font-semibold">{lender.name}</span>, {t.lender.expires(dateTime(share.expiresAt, locale))}
            </p>
            <h1 className="mt-2 text-3xl font-semibold tracking-[-0.03em] sm:text-4xl">{t.lender.title(stored.version)}</h1>
            <p className="mt-3 max-w-[72ch] text-sm leading-relaxed text-muted">
              {t.lender.computed(dateTime(stored.createdAt, locale), stored.report.engineVersion)}
              {owner?.isSynthetic && t.lender.syntheticNote}
              {t.lender.privacyNote}
            </p>
          </div>

          {openAppeals.length > 0 && (
            <div className="rounded border-l-4 border-warn bg-warn-bg p-5 text-warn sm:p-6" role="note">
              <h2 className="font-semibold">{t.lender.disputes(openAppeals.length)}</h2>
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

          <section data-reveal data-tour="decide" className="rule rounded border-[1.5px] bg-surface p-5 sm:p-8">
            <h2 className="text-2xl font-semibold tracking-[-0.02em]">{t.lender.decideTitle}</h2>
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
          <div className="keep-ink">
            <Disclaimer />
          </div>
        </div>
      </div>
    </>
  );
}
