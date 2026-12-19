import type { Explanation, Report } from "@proofly/engine";
import { money, monthLabel, pct } from "@/lib/format";

const FLAG_TEXT: Record<string, string> = {
  insufficient_income_history: "Not enough months with income to estimate an installment yet.",
  no_bill_history: "No bills found, so on-time payment could not be measured.",
  unpaid_bills: "Some bills are past due and unpaid.",
  negative_disposable_income: "Monthly obligations are higher than monthly income.",
};

function Metric({ label, value, explanation }: { label: string; value: string; explanation?: Explanation }) {
  return (
    <div className="rounded-xl border border-line bg-white p-5">
      <p className="text-sm text-muted">{label}</p>
      <p className="tabular mt-1 text-2xl font-bold">{value}</p>
      {explanation && (
        <details className="group mt-3">
          <summary className="cursor-pointer list-none text-xs font-semibold text-trail-dark">
            <span className="group-open:hidden">Why this number?</span>
            <span className="hidden group-open:inline">Hide explanation</span>
          </summary>
          <p className="mt-2 text-sm leading-relaxed text-ink/75">{explanation.summary}</p>
          <dl className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1 text-xs">
            {Object.entries(explanation.inputs).map(([k, v]) => (
              <div key={k} className="contents">
                <dt className="text-muted">{k.replaceAll("_", " ")}</dt>
                <dd className="tabular text-right font-medium">{v === null ? "n/a" : String(v)}</dd>
              </div>
            ))}
          </dl>
        </details>
      )}
    </div>
  );
}

export function ReportView({ report, currency }: { report: Report; currency: string }) {
  const ex = (f: string) => report.explanations.find((e) => e.field === f);
  const maxBar = Math.max(1, ...report.monthly.map((m) => Math.max(m.income, m.rent + m.utilities + m.loanPayments)));

  return (
    <div className="space-y-8">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Metric label="Monthly income" value={money(report.monthlyIncome, currency)} explanation={ex("monthly_income")} />
        <Metric label="Income stability" value={pct(report.incomeStability)} explanation={ex("income_stability")} />
        <Metric label="Bills paid on time" value={pct(report.paymentCompliance)} explanation={ex("payment_compliance")} />
        <Metric label="Affordable installment" value={money(report.affordableQuota, currency)} explanation={ex("affordable_quota")} />
      </div>

      {report.flags.length > 0 && (
        <ul className="space-y-1 rounded-xl bg-warn-bg p-4 text-sm text-warn">
          {report.flags.map((f) => (
            <li key={f}>{FLAG_TEXT[f] ?? f}</li>
          ))}
        </ul>
      )}

      <div className="rounded-xl border border-line bg-white p-5">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h3 className="font-semibold">Month by month</h3>
          <p className="flex gap-4 text-xs text-muted">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm bg-trail" /> Income
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm bg-ink/70" /> Rent, utilities and debt
            </span>
          </p>
        </div>
        <div className="mt-4 space-y-3">
          {report.monthly.map((m) => {
            const out = m.rent + m.utilities + m.loanPayments;
            return (
              <div key={m.month} className="grid grid-cols-[5.5rem_1fr] items-center gap-3 text-sm">
                <span className="text-muted">{monthLabel(m.month)}</span>
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <div className="h-2.5 rounded-sm bg-trail" style={{ width: `${(m.income / maxBar) * 82}%` }} />
                    <span className="tabular text-xs">{money(m.income, currency)}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="h-2.5 rounded-sm bg-ink/70" style={{ width: `${(out / maxBar) * 82}%` }} />
                    <span className="tabular text-xs">{money(out, currency)}</span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
        <p className="mt-4 text-xs text-muted">
          Engine v{report.engineVersion}. Window {monthLabel(report.window.from)} to {monthLabel(report.window.to)}, computed as of{" "}
          {report.asOf}.
        </p>
      </div>
    </div>
  );
}
