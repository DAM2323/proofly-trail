import type { Report } from "@proofly/engine";
import { getT } from "@/i18n/server";
import { money } from "@/lib/format";

/** The month's income split in three: what is already committed, the new installment, and what is left to live on. */
export async function MoneyBar({ report, currency }: { report: Report; currency: string }) {
  const { t, locale } = await getT();
  const committed =
    report.monthlyIncome - report.affordableQuota - (report.leftForLiving ?? report.monthlyIncome - report.monthlyObligations - report.affordableQuota);
  const left = report.monthlyIncome - committed - report.affordableQuota;
  const parts = [
    { label: t.report.money.obligations, value: committed, tone: "bg-ink" },
    { label: t.report.money.quota, value: report.affordableQuota, tone: "bg-[#ffc61a] dark:bg-inverse" },
    { label: t.report.money.left, value: left, tone: "border-2 border-ink" },
  ].filter((p) => p.value > 0);
  return (
    <div>
      <h3 className="font-semibold">{t.report.money.title(money(report.monthlyIncome, currency, locale))}</h3>
      <div className="mt-3 flex h-12 gap-1" aria-hidden>
        {parts.map((p, i) => (
          <div
            key={p.label}
            data-grow
            className={`rounded-sm ${p.tone}`}
            style={{ width: `${(p.value / report.monthlyIncome) * 100}%`, "--d": `${i * 160}ms` } as React.CSSProperties}
          />
        ))}
      </div>
      <dl className="mt-3 space-y-1.5 text-sm">
        {parts.map((p) => (
          <div key={p.label} className="flex items-center gap-2.5">
            <dt className="flex items-center gap-2.5">
              <span className={`h-3 w-3 shrink-0 rounded-sm ${p.tone}`} aria-hidden />
              {p.label}
            </dt>
            <dd className="tabular ml-auto font-semibold">{money(p.value, currency, locale)}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
