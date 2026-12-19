import { computeReport } from "@proofly/engine";
import { LUCIA } from "@proofly/demo-data";
import type { Metadata } from "next";
import { LoanSimulator } from "@/components/loan-simulator";
import { Logo } from "@/components/logo";
import { ReportView } from "@/components/report-view";
import { SyntheticBadge } from "@/components/synthetic-badge";

export const metadata: Metadata = { title: "Demo report | Proofly Trail" };

const KIND_LABEL: Record<string, string> = {
  wallet_statement: "Wallet statement",
  payslip: "Payslip",
  utility_bill: "Utility bill",
  rent_receipt: "Rent receipt",
  bank_statement: "Bank statement",
};

export default function DemoPage() {
  const persona = LUCIA;
  const report = computeReport(persona.input);

  return (
    <main>
      <header className="border-b border-line bg-white">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-6 py-4">
          <Logo />
          <SyntheticBadge />
        </div>
      </header>

      <div className="mx-auto max-w-5xl space-y-10 px-6 py-10">
        <section>
          <h1 className="text-3xl font-bold tracking-tight">{persona.displayName}</h1>
          <p className="mt-3 max-w-3xl leading-relaxed text-ink/75">{persona.story}</p>
          <ul className="mt-5 flex flex-wrap gap-2">
            {persona.documents.map((d) => (
              <li key={d.id} className="rounded-lg border border-line bg-white px-3 py-2 text-sm">
                <span className="font-medium">{d.title}</span>
                <span className="text-muted"> · {KIND_LABEL[d.kind]} · {d.period}</span>
              </li>
            ))}
          </ul>
        </section>

        <section>
          <h2 className="mb-4 text-xl font-bold tracking-tight">Affordability report</h2>
          <ReportView report={report} currency={persona.currency} />
        </section>

        <section className="rounded-xl border border-line bg-white p-6">
          <h2 className="text-xl font-bold tracking-tight">Try a loan against this report</h2>
          <p className="mb-6 mt-1 text-sm text-muted">The same calculator a lender sees. Move the sliders to compare offers.</p>
          <LoanSimulator affordableQuota={report.affordableQuota} currency={persona.currency} />
        </section>
      </div>
    </main>
  );
}
