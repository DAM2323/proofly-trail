import { CountUp } from "@/components/motion/count-up";
import type { Explanation, Report } from "@proofly/engine";
import { getT } from "@/i18n/server";
import { explanationText } from "@/i18n/report-text";
import { money, monthLabel, monthShort, num, pct } from "@/lib/format";

type Field = "monthly_income" | "income_stability" | "payment_compliance" | "affordable_quota";

async function Why({ explanation, report, tone = "default" }: { explanation?: Explanation; report: Report; tone?: "default" | "inverse" }) {
  const { t, locale } = await getT();
  if (!explanation) return null;
  const sub = tone === "inverse" ? "opacity-70" : "text-muted";
  return (
    <details className="group mt-4">
      <summary
        className={`inline-flex cursor-pointer list-none items-center gap-1.5 text-xs font-semibold ${tone === "inverse" ? "text-trail" : "text-trail-dark"}`}
      >
        <svg viewBox="0 0 12 12" className="h-3 w-3 transition-transform group-open:rotate-90" aria-hidden>
          <path d="M4 2.5L7.5 6 4 9.5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
        <span className="group-open:hidden">{t.report.why}</span>
        <span className="hidden group-open:inline">{t.report.hide}</span>
      </summary>
      <p className="mt-2 text-sm leading-relaxed opacity-85">{explanationText(explanation, report, locale)}</p>
      <dl className="mt-3 grid grid-cols-[1fr_auto] gap-x-4 gap-y-1 text-xs">
        {Object.entries(explanation.inputs).map(([k, v]) => (
          <div key={k} className="contents">
            <dt className={sub}>{t.report.inputs[k] ?? k.replaceAll("_", " ")}</dt>
            <dd className="tabular text-right font-medium">{v === null ? t.report.na : typeof v === "number" ? num(v, locale) : String(v)}</dd>
          </div>
        ))}
      </dl>
    </details>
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
        <h3 className="font-semibold">{t.report.monthly}</h3>
        <p className="flex gap-4 text-xs text-muted">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-trail" /> {t.report.income}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-ink/60" /> {t.report.outgoing}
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
                    className="h-2.5 rounded-full bg-trail"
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
                    className="h-2.5 rounded-full bg-ink/60"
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

  return (
    <div className="space-y-6">
      <div className="grid gap-4 lg:grid-cols-[1.1fr_2fr]">
        {/* The headline figure gets its own weight; the inputs to it sit beside it. */}
        <div
          data-reveal="zoom"
          data-tour="quota"
          className="relative overflow-hidden rounded-[24px] bg-inverse p-6 text-on-inverse sm:p-7 dark:bg-mint dark:text-ink print:border print:border-line print:bg-surface print:text-ink"
        >
          <div className="topo drift pointer-events-none absolute -right-24 -top-24 h-72 w-96 opacity-25" aria-hidden />
          <p className="relative text-sm opacity-75">{t.report.metrics.affordable_quota}</p>
          <p className="tabular relative mt-2 text-[2.6rem] font-bold leading-none tracking-[-0.035em] sm:text-5xl">
            <CountUp value={report.affordableQuota} currency={currency} locale={locale} />
          </p>
          <p className="relative mt-2 text-sm opacity-75">{t.common.perMonth}</p>
          <div className="relative">
            <Why explanation={ex("affordable_quota")} report={report} tone="inverse" />
          </div>
        </div>
        <div className="grid gap-4 sm:grid-cols-3">
          {small.map((m, i) => (
            <div
              key={m.field}
              data-reveal
              style={{ "--d": `${120 + i * 100}ms` } as React.CSSProperties}
              className="rounded-2xl border border-line bg-surface p-5 transition-[transform,box-shadow] duration-300 hover:-translate-y-1 hover:shadow-[0_18px_36px_-24px_rgba(15,23,42,0.45)]"
            >
              <p className="text-sm text-muted">{t.report.metrics[m.field]}</p>
              <p className="tabular mt-1.5 text-2xl font-bold tracking-[-0.02em]">{m.value}</p>
              <Why explanation={ex(m.field)} report={report} />
            </div>
          ))}
        </div>
      </div>

      {report.flags.length > 0 && (
        <ul className="space-y-1 rounded-2xl border border-warn/30 bg-warn-bg p-4 text-sm text-warn">
          {report.flags.map((f) => (
            <li key={f} className="flex gap-2">
              <span aria-hidden>!</span>
              {t.report.flags[f] ?? f}
            </li>
          ))}
        </ul>
      )}

      {collapseMonthly ? (
        <details className="group/monthly rounded-2xl border border-line bg-surface">
          <summary className="flex cursor-pointer list-none items-center gap-2 px-5 py-4 text-sm font-semibold text-trail-dark sm:px-6">
            <svg viewBox="0 0 12 12" className="h-3 w-3 transition-transform group-open/monthly:rotate-90" aria-hidden>
              <path d="M4 2l4 4-4 4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            {t.app.showMonthly}
          </summary>
          <div className="px-5 pb-5 sm:px-6 sm:pb-6">{monthly}</div>
        </details>
      ) : (
        <div data-reveal className="rounded-2xl border border-line bg-surface p-5 sm:p-6">
          {monthly}
        </div>
      )}
    </div>
  );
}
