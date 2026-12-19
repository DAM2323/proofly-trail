import { suggestImprovements } from "@proofly/engine";
import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { AppealPanel } from "@/components/app/appeal-panel";
import { CoachPanel } from "@/components/app/coach-panel";
import { DocumentsPanel } from "@/components/app/documents-panel";
import { PrintButton } from "@/components/app/misc";
import { Section } from "@/components/app/section";
import { SharePanel } from "@/components/app/share-panel";
import { StartDemoButton } from "@/components/start-demo";
import { Logo } from "@/components/logo";
import { LoanSimulator } from "@/components/loan-simulator";
import { ReportView } from "@/components/report-view";
import { SyntheticBadge } from "@/components/synthetic-badge";
import { money } from "@/lib/format";
import { STATUS_LABEL } from "@/lib/fields";
import { getRepo } from "@/server/context";
import { SANDBOX_OFFLINE_NOTE, sandboxEnabled } from "@/server/deployment";
import { serverEnv } from "@/server/env";
import { MAX_DOCUMENTS_PER_USER } from "@/server/services";
import { currentUserId } from "@/server/session";

export const metadata: Metadata = { title: "My report | Proofly Trail" };

const NAV = [
  ["report", "Report"],
  ["improve", "Improve"],
  ["documents", "Documents"],
  ["share", "Share"],
  ["decisions", "Decisions"],
  ["disputes", "Disputes"],
  ["activity", "Activity"],
];

export default function AppPage() {
  return (
    <main>
      <header className="sticky top-0 z-10 border-b border-line bg-white/95 backdrop-blur print:static">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-6 py-3">
          <Logo />
          <nav className="hidden gap-4 text-sm text-ink/70 md:flex print:hidden">
            {NAV.map(([id, label]) => (
              <a key={id} href={`#${id}`} className="hover:text-ink">
                {label}
              </a>
            ))}
          </nav>
        </div>
      </header>
      <Suspense fallback={<Loading />}>
        <Dashboard />
      </Suspense>
    </main>
  );
}

function Loading() {
  return (
    <div className="mx-auto flex max-w-5xl items-center gap-3 px-6 py-16 text-sm text-muted" role="status">
      <span className="h-4 w-4 animate-spin rounded-full border-2 border-trail border-t-transparent" />
      Loading your report. The first visit after a quiet period can take a few seconds while the server wakes up.
    </div>
  );
}

const fmt = (iso: string) => new Date(iso).toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short", timeZone: "UTC" }) + " UTC";

const ACTION_LABEL: Record<string, string> = {
  "demo.started": "Demo account created with synthetic documents",
  "report.created": "Report computed",
  "document.extracted": "Document read by AI",
  "document.deleted": "Document removed",
  "report.shared": "Share link created",
  "share.revoked": "Share link revoked",
  "report.viewed": "A lender opened your report",
  "request.decided": "A lender recorded a decision",
  "appeal.created": "You filed a dispute",
  "coach.generated": "AI explanation generated",
};

async function Dashboard() {
  const userId = await currentUserId(); // reads cookies first, so nothing below runs at build time
  await connection(); // the database driver reads the clock; render strictly at request time
  const repo = await getRepo();
  const user = userId ? await repo.getUser(userId) : null;
  if (!user) {
    return (
      <div className="mx-auto max-w-xl px-6 py-20 text-center">
        <h1 className="text-2xl font-bold">No report open</h1>
        {sandboxEnabled() ? (
          <>
            <p className="mt-3 text-muted">Start the demo to get your own sandbox with a synthetic persona. No account or personal data needed.</p>
            <div className="mt-6 flex justify-center">
              <StartDemoButton />
            </div>
          </>
        ) : (
          <>
            <p className="mt-3 text-muted">{SANDBOX_OFFLINE_NOTE}</p>
            <div className="mt-6 flex justify-center">
              <a href="/demo" className="rounded-lg bg-ink px-5 py-3 text-sm font-semibold text-white hover:bg-ink/90">
                See the demo report
              </a>
            </div>
          </>
        )}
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

  return (
    <div className="mx-auto max-w-5xl space-y-14 px-6 py-10">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-3xl font-bold tracking-tight">{user.fullName ?? "My report"}</h1>
            {user.isSynthetic && <SyntheticBadge />}
          </div>
          <p className="mt-2 max-w-2xl text-sm text-muted print:hidden">
            {user.isSynthetic
              ? "This is your private demo sandbox, filled with a synthetic persona's documents. Everything you do here stays in this sandbox."
              : "Your file, built from your own documents."}
            {!env.persistent && " This deployment keeps demo data in memory, so a sandbox can reset when the server restarts."}
          </p>
        </div>
        <div className="flex gap-2 print:hidden">
          <PrintButton />
          <form action="/api/logout" method="post">
            <button className="rounded-lg border border-line bg-white px-3 py-1.5 text-sm font-medium hover:border-ink">Leave demo</button>
          </form>
        </div>
      </div>

      <Section id="report" title="Affordability report" printable intro={stored ? `Version ${stored.version}, computed ${fmt(stored.createdAt)}. Every figure shows how it was calculated.` : undefined}>
        {stored ? <ReportView report={stored.report} currency={currency} /> : <p className="text-muted">Add documents to compute your first report.</p>}
      </Section>

      {stored && (
        <Section id="simulate" title="Try a loan against your report" intro="The same calculator a lender sees.">
          <div className="rounded-xl border border-line bg-white p-6">
            <LoanSimulator affordableQuota={stored.report.affordableQuota} currency={currency} />
          </div>
        </Section>
      )}

      {stored && (
        <Section id="improve" title="What would improve your profile" intro="Concrete steps, each checked against the same rules.">
          <CoachPanel suggestions={suggestions} currency={currency} aiConfigured={env.aiConfigured} />
        </Section>
      )}

      <Section id="documents" title="Your documents" intro="The report is computed only from these. Removing one recomputes the report.">
        <DocumentsPanel
          docs={docs.map(({ id, kind, title, status, isSynthetic, errorMessage, transactionCount, billCount }) => ({ id, kind, title, status, isSynthetic, errorMessage, transactionCount, billCount }))}
          aiConfigured={env.aiConfigured}
          maxDocs={MAX_DOCUMENTS_PER_USER}
        />
      </Section>

      {stored && (
        <Section id="share" title="Share with a lender" intro="You choose who sees your report and for how long.">
          <SharePanel
            reportId={stored.id}
            lenders={lenders.map(({ id, name }) => ({ id, name }))}
            shares={shares.map((s) => ({ id: s.id, lenderName: s.lender.name, reportVersion: s.reportVersion, expiresAt: s.expiresAt, revokedAt: s.revokedAt, active: s.active }))}
          />
        </Section>
      )}

      <Section id="decisions" title="Lender decisions" intro="What lenders decided after opening your link.">
        {requests.length === 0 ? (
          <p className="rounded-xl border border-line bg-white p-5 text-sm text-muted">No decisions yet. Share your report and open the link as the lender to try it.</p>
        ) : (
          <ul className="divide-y divide-line rounded-xl border border-line bg-white text-sm">
            {requests.map((r) => (
              <li key={r.id} className="px-4 py-3">
                <p className="font-medium">
                  {r.lender.name}: <span className={r.status === "approved" ? "text-trail-dark" : "text-warn"}>{STATUS_LABEL[r.status]}</span>
                </p>
                <p className="tabular text-ink/75">
                  {money(r.amount, currency)} over {r.termMonths} months at {r.annualRate}% a year
                </p>
                {r.decisionNote && <p className="mt-1 text-ink/75">&ldquo;{r.decisionNote}&rdquo;</p>}
              </li>
            ))}
          </ul>
        )}
      </Section>

      {stored && (
        <Section id="disputes" title="Dispute a figure" intro="If something is wrong, say so. Disputes are attached to the report and shown to every lender with a link.">
          <AppealPanel reportId={stored.id} appeals={appeals.map(({ id, field, explanation, status, createdAt }) => ({ id, field, explanation, status, createdAt }))} />
        </Section>
      )}

      <Section id="activity" title="Activity" intro="Everything that happened to your file, including every time a lender opened it.">
        <ul className="divide-y divide-line rounded-xl border border-line bg-white text-sm">
          {audit.map((a, i) => (
            <li key={i} className="flex flex-wrap justify-between gap-2 px-4 py-2.5">
              <span>
                {ACTION_LABEL[a.action] ?? a.action}
                {a.detail && typeof a.detail === "object" && "lender" in a.detail ? <span className="text-muted"> · {String((a.detail as { lender: string }).lender)}</span> : null}
              </span>
              <span className="text-xs text-muted">{fmt(a.at)}</span>
            </li>
          ))}
        </ul>
      </Section>
    </div>
  );
}
