import { CountUp } from "@/components/motion/count-up";
import { maxPrincipal, type Explanation, type Report } from "@proofly/engine";
import { MoneyBar } from "@/components/money-bar";
import { EXAMPLE_LOAN } from "@/lib/example-loan";
import { getT } from "@/i18n/server";
import { explanationText } from "@/i18n/report-text";
import { money, monthLabel, monthShort, num, pct } from "@/lib/format";

type Field = "monthly_income" | "income_stability" | "payment_compliance" | "affordable_quota";

async function Why({ explanation, report }: { explanation?: Explanation; report: Report }) {
  const { t, locale } = await getT();
  if (!explanation) return null;
  return (
    <details className="group mt-1.5">
      <summary className="inline-flex min-h-8 cursor-pointer list-none items-center gap-1.5 text-xs font-semibold underline decoration-dotted underline-offset-4">
        <svg viewBox="0 0 12 12" className="h-3 w-3 transition-transform group-open:rotate-90" aria-hidden>
          <path d="M4 2.5L7.5 6 4 9.5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
        <span className="group-open:hidden">{t.report.why}</span>
        <span className="hidden group-open:inline">{t.report.hide}</span>
      </summary>
      <p className="mt-2 text-sm leading-relaxed">{explanationText(explanation, report, locale)}</p>
      <dl className="mt-3 grid grid-cols-[1fr_auto] gap-x-4 gap-y-1 text-xs">
        {Object.entries(explanation.inputs).map(([k, v]) => (
          <div key={k} className="contents">
            <dt className="text-muted">{t.report.inputs[k] ?? k.replaceAll("_", " ")}</dt>
            <dd className="tabular text-right font-medium">{v === null ? t.report.na : typeof v === "number" ? num(v, locale) : String(v)}</dd>
          </div>
        ))}
      </dl>
    </details>
  );
}

function Mark({ ok = false }: { ok?: boolean }) {
  return (
    <svg viewBox="0 0 20 20" className={`mt-px h-4 w-4 shrink-0 ${ok ? "text-trail" : "text-warn"}`} aria-hidden>
      <circle cx="10" cy="10" r="8.5" fill="none" stroke="currentColor" strokeWidth="1.8" />
      <path
        d={ok ? "M6 10.4l2.7 2.7L14 7.6" : "M10 5.5v5.5M10 13.8v.4"}
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** With collapseMonthly, the month-by-month chart sits behind a disclosure so the first screen stays short. */
export async function ReportView({ report, currency, collapseMonthly = false }: { report: Report; currency: string; collapseMonthly?: boolean }) {
  const { t, locale } = await getT();
  const ex = (f: Field) => report.explanations.find((e) => e.field === f);
  const maxBar = Math.max(1, ...report.monthly.map((m) => Math.max(m.income, m.rent + m.utilities + m.loanPayments)));
  const small: { field: Field; value: string }[] = [
    {
      field: "monthly_income",
      value: money(report.monthlyIncome, currency, locale),
    },
    { field: "income_stability", value: pct(report.incomeStability, locale) },
    {
      field: "payment_compliance",
      value: pct(report.paymentCompliance, locale),
    },
  ];

  const monthly = (
    <>
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 className="label text-muted">{t.report.monthly}</h3>
        <p className="flex gap-4 text-xs text-muted">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 bg-ink" /> {t.report.income}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 border-2 border-ink" /> {t.report.outgoing}
          </span>
        </p>
      </div>
      <div className="mt-5 space-y-3.5">
        {report.monthly.map((m, i) => {
          const out = m.rent + m.utilities + m.loanPayments;
          return (
            <div key={m.month} className="grid grid-cols-[3.5rem_1fr] items-center gap-3 text-sm sm:grid-cols-[5.5rem_1fr]">
              <span className="text-muted capitalize" title={monthLabel(m.month, locale)}>
                <span className="sm:hidden">{monthShort(m.month, locale)}</span>
                <span className="hidden sm:inline">{monthLabel(m.month, locale)}</span>
              </span>
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <div
                    data-grow
                    className="h-2.5 bg-ink"
                    style={
                      {
                        width: `${(m.income / maxBar) * 72}%`,
                        "--d": `${200 + i * 90}ms`,
                      } as React.CSSProperties
                    }
                  />
                  <span className="tabular text-xs">{money(m.income, currency, locale)}</span>
                </div>
                <div className="flex items-center gap-2">
                  <div
                    data-grow
                    className="h-2.5 border-2 border-ink"
                    style={
                      {
                        width: `${(out / maxBar) * 72}%`,
                        "--d": `${260 + i * 90}ms`,
                      } as React.CSSProperties
                    }
                  />
                  <span className="tabular text-xs text-muted">{money(out, currency, locale)}</span>
                </div>
              </div>
            </div>
          );
        })}
      </div>
      <p className="mt-5 text-xs text-muted">
        {t.report.footer(report.engineVersion, monthLabel(report.window.from, locale), monthLabel(report.window.to, locale), report.asOf)}
      </p>
    </>
  );

  const ev = report.evidence;
  const amount = (x: number) => money(x, currency, locale);
  const e = t.report.evidence;
  const good: string[] = [];
  const watch: string[] = [];
  if (ev) {
    const has = (f: Report["flags"][number]) => report.flags.includes(f);
    if (ev.paidBills > 0) good.push(e.confirmed(ev.confirmedBills, ev.paidBills));
    if (ev.monthsAnalysed > 0 && !has("rent_gaps") && !has("utility_gaps")) good.push(e.covered);
    if (ev.declaredMonthlyDebt === 0) good.push(e.noDebt);
    else if (ev.declaredMonthlyDebt) good.push(e.debt(amount(ev.declaredMonthlyDebt)));
    if (ev.repeatedBills + ev.repeatedTransactions > 0) good.push(e.repeated(ev.repeatedBills + ev.repeatedTransactions));
    if (has("rent_gaps")) watch.push(e.rentGaps(ev.monthsAnalysed - ev.rentMonths, ev.monthsAnalysed));
    if (has("utility_gaps")) watch.push(e.utilityGaps(ev.monthsAnalysed - ev.utilityMonths, ev.monthsAnalysed));
    if (has("debt_not_declared")) watch.push(e.debtUnknown);
    if (has("large_deposits")) watch.push(e.largeDeposits(ev.largeDeposits));
  }
  watch.push(...report.flags.filter((f) => t.report.flags[f]).map((f) => t.report.flags[f]!));
  watch.push(e.notVerified);
  const loan = maxPrincipal(report.affordableQuota, EXAMPLE_LOAN.ratePct, EXAMPLE_LOAN.months);

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,32rem)_minmax(0,1fr)] lg:items-start print:block print:space-y-6">
      {/* The report is a receipt: the headline figure, a stamp, then one dashed line per input. */}
      <div data-reveal data-tour="quota" className="slip quota-slip px-5 pt-5 sm:px-7 sm:pt-7 print:border print:border-line">
        <div className="flex items-start justify-between gap-3">
          <p className="label text-muted">{t.report.metrics.affordable_quota}</p>
          <span className="stamp-mark stamp shrink-0 text-trail">{t.report.stamp}</span>
        </div>
        <p className="figure tabular mt-3 whitespace-nowrap text-[2.15rem] leading-none min-[400px]:text-[2.7rem] sm:text-[4.2rem]">
          <CountUp value={report.affordableQuota} currency={currency} locale={locale} />
        </p>
        <Why explanation={ex("affordable_quota")} report={report} />
        <div className="rule mt-5 border-t">
          {small.map((m) => (
            <div key={m.field} className="rule border-b py-3">
              <dl className="flex items-baseline justify-between gap-4">
                <dt className="text-sm">{t.report.metrics[m.field]}</dt>
                <dd className="tabular text-lg font-semibold">{m.value}</dd>
              </dl>
              <Why explanation={ex(m.field)} report={report} />
            </div>
          ))}
        </div>
      </div>

      <div className="space-y-6">
        <div data-reveal className="max-w-xl break-inside-avoid">
          {report.affordableQuota > 0 ? (
            <>
              <MoneyBar report={report} currency={currency} />
              <p className="mt-5 text-lg font-semibold leading-snug">
                {t.report.money.loan(amount(Math.floor(loan / 100) * 100), EXAMPLE_LOAN.months, EXAMPLE_LOAN.ratePct)}
              </p>
              <p className="mt-1 text-sm text-muted">{t.report.money.loanNote}</p>
            </>
          ) : (
            <p className="text-lg font-semibold leading-snug">{t.report.money.none}</p>
          )}
        </div>

        <div data-reveal data-tour="evidence" className="max-w-xl break-inside-avoid rounded border border-line bg-surface p-5 sm:p-6">
          <h3 className="font-semibold">{e.title}</h3>
          <ul className="mt-3 space-y-2.5 text-sm leading-snug">
            {good.map((x) => (
              <li key={x} className="flex gap-2.5">
                <Mark ok />
                {x}
              </li>
            ))}
            {watch.map((x) => (
              <li key={x} className="flex gap-2.5">
                <Mark />
                {x}
              </li>
            ))}
          </ul>
        </div>

        {collapseMonthly ? (
          <details className="group/monthly rounded border border-line bg-surface">
            <summary className="flex cursor-pointer list-none items-center gap-2 px-5 py-4 text-sm font-semibold sm:px-6">
              <svg viewBox="0 0 12 12" className="h-3 w-3 transition-transform group-open/monthly:rotate-90" aria-hidden>
                <path d="M4 2l4 4-4 4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
              {t.app.showMonthly}
            </summary>
            <div className="px-5 pb-5 sm:px-6 sm:pb-6">{monthly}</div>
          </details>
        ) : (
          <div data-reveal className="max-w-xl rounded border border-line bg-surface p-5 sm:p-6">
            {monthly}
          </div>
        )}
      </div>
    </div>
  );
}
