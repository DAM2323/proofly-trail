import { computeReport } from "@proofly/engine";
import { LUCIA } from "@proofly/demo-data";
import Image from "next/image";
import Link from "next/link";
import { PaymentTrail, type TrailRow } from "@/components/landing/payment-trail";
import { MoneyBar } from "@/components/money-bar";
import { NavLink, SiteHeader } from "@/components/site-header";
import { StartDemoButton } from "@/components/start-demo";
import { getT } from "@/i18n/server";
import { money, monthLabel, monthShort } from "@/lib/format";
import { sandboxEnabled } from "@/server/deployment";

const ROW_KINDS = ["rent", "electricity", "water", "phone"] as const;
const DAY = 86_400_000;

/** Lucía's bills laid out by month, judged with the engine's own grace period. */
function trailData() {
  const report = computeReport(LUCIA.input);
  const months = report.monthly.map((m) => m.month);
  const grace = report.params.graceDays;
  let onTime = 0;
  let total = 0;
  const rows: TrailRow[] = ROW_KINDS.map((kind) => ({
    kind,
    cells: months.map((month) => {
      const bill = LUCIA.input.billPayments.find((b) => b.kind === kind && b.dueDate.startsWith(month));
      if (!bill) return "none";
      total += 1;
      const late = !bill.paidDate || Date.parse(bill.paidDate) - Date.parse(bill.dueDate) > grace * DAY;
      if (!late) onTime += 1;
      return late ? "late" : "on_time";
    }),
  }));
  return { report, months, rows, onTime, total };
}

export default async function Home() {
  const { t, locale } = await getT();
  const { report, months, rows, onTime, total } = trailData();
  const sandbox = sandboxEnabled();

  return (
    <main>
      <SiteHeader sun>
        <NavLink href="#how">{t.common.nav.how}</NavLink>
        <NavLink href={`/${locale}/demo`}>{t.common.nav.demo}</NavLink>
        {sandbox && <NavLink href={`/${locale}/app`}>{t.common.nav.app}</NavLink>}
      </SiteHeader>

      {/* The person: sunny, smiling, with the result already in front of them. */}
      <section className="sun overflow-hidden">
        <div className="relative mx-auto max-w-6xl px-5 sm:px-8 xl:h-[min(calc(100svh-57px),760px)] xl:min-h-[640px]">
          <div className="relative z-10 pt-8 xl:flex xl:h-full xl:max-w-[46rem] xl:flex-col xl:justify-center xl:pb-10 xl:pt-0">
            <h1 className="text-[clamp(2.9rem,13.4vw,5.2rem)] leading-[0.94] xl:text-[6.1rem]">
              {t.landing.title.map((line) => (
                <span key={line} className="block whitespace-nowrap">
                  {line}{" "}
                </span>
              ))}
            </h1>
            <p className="mt-6 max-w-[27ch] text-xl font-medium leading-snug sm:text-2xl">{t.landing.lead}</p>
            <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-3">
              <DemoCta />
              {sandbox && (
                <Link href={`/${locale}/demo`} className="py-2 font-bold underline decoration-2 underline-offset-4">
                  {t.cta.readOnly}
                </Link>
              )}
            </div>
            <p className="mt-5 max-w-[27ch] text-sm font-medium">{sandbox ? t.landing.demoNote : t.cta.sandboxOffline}</p>
          </div>
          <div className="relative mt-6 h-[30rem] xl:absolute xl:inset-y-0 xl:right-[min(0px,calc((72rem-100vw)/2))] xl:mt-0 xl:h-auto xl:w-[44rem]">
            <Image
              src="/people/shop-owner-cut.webp"
              alt={t.landing.heroAlt}
              width={868}
              height={1029}
              priority
              quality={90}
              sizes="(min-width: 1024px) 600px, 100vw"
              className="absolute -right-10 bottom-0 h-full w-auto max-w-none sm:-right-8 xl:right-0 xl:h-[94%]"
            />
            <div className="rise absolute bottom-5 left-0 w-[15.5rem] xl:bottom-10 xl:left-2 xl:w-[18.5rem]" style={{ "--d": "300ms" } as React.CSSProperties}>
              <div className="sheet slip -rotate-3 px-5 pt-5 xl:px-6 xl:pt-6">
                <p className="text-lg font-bold">{t.landing.receipt.title}</p>
                <dl className="rule mt-3 space-y-1.5 border-t-2 pt-3 text-sm xl:text-[0.95rem]">
                  {rows.map((row) => (
                    <div key={row.kind} className="flex justify-between gap-3">
                      <dt>{t.landing.trail.rows[row.kind]}</dt>
                      <dd className="tabular font-bold">{t.landing.receipt.onTime(row.cells.filter((c) => c === "on_time").length, row.cells.length)}</dd>
                    </div>
                  ))}
                </dl>
                <div className="rule mt-3 border-t-2 pt-3">
                  <p className="font-semibold">{t.landing.receipt.result}</p>
                  <p className="figure whitespace-nowrap text-[2rem] leading-tight xl:text-[2.5rem]">{money(report.affordableQuota, LUCIA.currency, locale)}</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Three steps, each showing the thing itself */}
      <section id="how" className="mx-auto max-w-6xl scroll-mt-16 px-5 py-16 sm:px-8 lg:py-20">
        <h2 className="max-w-[18ch] text-3xl leading-[1.05] sm:text-4xl">{t.landing.stepsTitle}</h2>
        <ol className="mt-10 grid gap-10 lg:grid-cols-3 lg:gap-8">
          {t.landing.steps.map((s, i) => (
            <li key={s.title}>
              <div className={`flex h-64 items-center overflow-hidden rounded ${i === 1 ? "border border-line bg-surface" : i === 2 ? "carbon" : ""}`}>
                {i === 0 && (
                  <Image
                    src="/samples/synthetic-electricity-photo-2026.jpg"
                    alt={t.landing.sampleAlt}
                    width={864}
                    height={1152}
                    sizes="(min-width: 1024px) 340px, 92vw"
                    className="h-full w-full object-cover object-[50%_30%]"
                  />
                )}
                {i === 1 && (
                  <div data-reveal className="w-full p-6">
                    <MoneyBar report={report} currency={LUCIA.currency} />
                  </div>
                )}
                {i === 2 && (
                  <div className="w-full p-6">
                    <span className="stamp-mark">{t.lender.copy}</span>
                    <p className="mt-4 text-sm font-semibold">{t.landing.receipt.result}</p>
                    <p className="figure whitespace-nowrap text-[2.2rem] leading-tight">{money(report.affordableQuota, LUCIA.currency, locale)}</p>
                    <div className="mt-4 flex gap-2 text-sm font-semibold" aria-hidden>
                      <span className="rounded bg-inverse px-3.5 py-2 text-on-inverse">{t.lender.approve}</span>
                      <span className="rounded border-[1.5px] border-current px-3.5 py-2">{t.lender.counter}</span>
                    </div>
                  </div>
                )}
              </div>
              <h3 className="mt-5 text-xl font-bold leading-tight tracking-[-0.015em]">
                {i + 1}. {s.title}
              </h3>
              <p className="mt-1.5 max-w-[38ch] leading-snug text-muted">{s.body}</p>
            </li>
          ))}
        </ol>
      </section>

      {/* The evidence behind the figure */}
      <section className="border-t border-line">
        <div className="mx-auto grid max-w-6xl gap-8 px-5 py-16 sm:px-8 lg:grid-cols-[1fr_36rem] lg:items-center lg:gap-12 lg:py-20">
          <div>
            <h2 className="max-w-[14ch] text-3xl leading-[1.05] sm:text-4xl">{t.landing.trailTitle}</h2>
            <p className="mt-5 max-w-[38ch] text-lg leading-snug">{t.landing.trailLead}</p>
            <p className="mt-4 max-w-[38ch] leading-snug text-muted">{t.landing.audience}</p>
          </div>
          <PaymentTrail
            months={months.map((m) => monthShort(m, locale))}
            monthTitles={months.map((m) => monthLabel(m, locale))}
            rows={rows}
            onTime={onTime}
            total={total}
            quota={report.affordableQuota}
            income={report.monthlyIncome}
            currency={LUCIA.currency}
            locale={locale}
          />
        </div>
      </section>

      {/* The lender's side, in the lender's color */}
      <section className="carbon">
        <div className="mx-auto grid max-w-6xl gap-8 px-5 py-16 sm:px-8 lg:grid-cols-[1.2fr_1fr] lg:items-center lg:gap-14 lg:py-20">
          <div>
            <h2 className="max-w-[20ch] text-3xl leading-[1.05] sm:text-4xl">{t.landing.lender.title}</h2>
            <div className="mt-8 grid gap-7 sm:grid-cols-2">
              {(
                [
                  [t.landing.lender.sees, t.landing.lender.seesItems],
                  [t.landing.lender.never, t.landing.lender.neverItems],
                ] as const
              ).map(([title, items]) => (
                <div key={title}>
                  <h3 className="border-b-2 border-lender pb-2 text-lg font-bold">{title}</h3>
                  <ul className="mt-3 space-y-2.5 leading-snug">
                    {items.map((x) => (
                      <li key={x}>{x}</li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </div>
          <Image
            src="/people/lender.webp"
            alt={t.landing.lender.imageAlt}
            width={1152}
            height={864}
            sizes="(min-width: 1024px) 460px, 92vw"
            className="w-full rounded"
          />
        </div>
      </section>

      {/* The question every lender asks, answered with its limit */}
      <section className="mx-auto grid max-w-6xl gap-8 px-5 py-16 sm:px-8 lg:grid-cols-[1fr_1.7fr] lg:py-20">
        <div>
          <h2 className="max-w-[15ch] text-3xl leading-[1.05] sm:text-4xl">{t.landing.trust.title}</h2>
          <div className="mt-8 hidden lg:block">
            <DemoCta />
          </div>
        </div>
        <div>
          <dl className="border-t border-line">
            {t.landing.trust.items.map((x) => (
              <div key={x.q} className="grid gap-1 border-b border-line py-4 sm:grid-cols-2 sm:gap-8">
                <dt className="font-bold leading-snug">{x.q}</dt>
                <dd className="leading-snug text-muted">{x.a}</dd>
              </div>
            ))}
          </dl>
          <p className="mt-6 text-sm text-muted">{t.landing.aiNote}</p>
          <div className="mt-8 lg:hidden">
            <DemoCta />
          </div>
        </div>
      </section>
    </main>
  );
}

/** Opens the sandbox, or the read-only report when this deployment has no database. */
async function DemoCta() {
  const { t, locale } = await getT();
  if (sandboxEnabled()) return <StartDemoButton />;
  return (
    <Link href={`/${locale}/demo`} className="inline-flex min-h-12 items-center rounded-full bg-inverse px-8 py-4 text-lg font-bold text-on-inverse">
      {t.cta.seeDemo}
    </Link>
  );
}
