import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { LenderDecision } from "@/components/lender-decision";
import { Disclaimer } from "@/components/disclaimer";
import { Logo } from "@/components/logo";
import { ReportView } from "@/components/report-view";
import { APPEALABLE_FIELDS, STATUS_LABEL } from "@/lib/fields";
import { money } from "@/lib/format";
import { getRepo } from "@/server/context";
import { hashToken } from "@/server/tokens";

export const metadata: Metadata = { title: "Shared report | Proofly Trail", robots: { index: false, follow: false } };

export default function LenderPage({ params }: PageProps<"/l/[token]">) {
  return (
    <main>
      <header className="border-b border-line bg-white">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-6 py-4">
          <Logo />
          <span className="rounded-full bg-ink px-2.5 py-0.5 text-xs font-medium text-white">Lender console</span>
        </div>
      </header>
      <Suspense
        fallback={
          <p className="mx-auto max-w-5xl px-6 py-16 text-sm text-muted" role="status">
            Opening the shared report...
          </p>
        }
      >
        <SharedReport params={params} />
      </Suspense>
    </main>
  );
}

const fmt = (iso: string) => new Date(iso).toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short", timeZone: "UTC" }) + " UTC";

async function SharedReport({ params }: { params: PageProps<"/l/[token]">["params"] }) {
  const { token } = await params;
  await connection(); // the database driver reads the clock; render strictly at request time
  const repo = await getRepo();
  const share = await repo.resolveShare(hashToken(token));
  if (!share) {
    return (
      <div className="mx-auto max-w-xl px-6 py-20 text-center">
        <h1 className="text-2xl font-bold">This link is no longer valid</h1>
        <p className="mt-3 text-muted">It has expired or the person revoked it. Ask them for a new link.</p>
      </div>
    );
  }
  const { stored, lender } = share;
  await repo.audit({ actor: `lender:${lender.id}`, action: "report.viewed", userId: stored.userId, targetId: stored.id, detail: { lender: lender.name } });
  const [appeals, decisions, owner] = await Promise.all([repo.listAppeals(stored.id), repo.listRequestsForShare(share.shareId), repo.getUser(stored.userId)]);
  const openAppeals = appeals.filter((a) => a.status === "open");

  return (
    <div className="mx-auto max-w-5xl space-y-10 px-6 py-10">
      <div>
        <p className="text-sm text-muted">
          Shared with <span className="font-medium text-ink">{lender.name}</span> · expires {fmt(share.expiresAt)}
        </p>
        <h1 className="mt-1 text-3xl font-bold tracking-tight">Affordability report v{stored.version}</h1>
        <p className="mt-2 max-w-3xl text-sm text-muted">
          Computed {fmt(stored.createdAt)} by rules engine v{stored.report.engineVersion} from documents the person uploaded.
          {owner?.isSynthetic && " This report was built from synthetic demo data."} You see figures and explanations only: no documents, transactions or names.
        </p>
      </div>

      {openAppeals.length > 0 && (
        <div className="rounded-xl border border-warn/40 bg-warn-bg p-5">
          <h2 className="font-semibold text-warn">The person disputes {openAppeals.length === 1 ? "a figure" : `${openAppeals.length} figures`} in this report</h2>
          <ul className="mt-2 space-y-2 text-sm">
            {openAppeals.map((a) => (
              <li key={a.id}>
                <span className="font-medium">{APPEALABLE_FIELDS[a.field] ?? a.field}:</span> {a.explanation}
              </li>
            ))}
          </ul>
        </div>
      )}

      <ReportView report={stored.report} currency={stored.currency} />

      <section className="rounded-xl border border-line bg-white p-6">
        <h2 className="text-xl font-bold tracking-tight">Simulate and decide</h2>
        <p className="mb-6 mt-1 text-sm text-muted">Set the terms, compare against the affordable installment, then record your decision. The person is notified in their file.</p>
        <LenderDecision token={token} affordableQuota={stored.report.affordableQuota} currency={stored.currency} />
      </section>

      {decisions.length > 0 && (
        <section>
          <h2 className="mb-3 text-lg font-bold">Your decisions on this link</h2>
          <ul className="divide-y divide-line rounded-xl border border-line bg-white text-sm">
            {decisions.map((d) => (
              <li key={d.id} className="px-4 py-3">
                <span className="font-medium">{STATUS_LABEL[d.status]}</span>
                <span className="tabular text-ink/75">
                  {" "}
                  · {money(d.amount, stored.currency)} · {d.termMonths} months · {d.annualRate}%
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
