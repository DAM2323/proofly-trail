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
        <div className="relative mx-auto max-w-7xl px-5 sm:px-8 xl:h-[min(calc(100svh-57px),760px)] xl:min-h-[640px]">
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
              {sandbox ? (
                <StartDemoButton />
              ) : (
                <Link
                  href={`/${locale}/demo`}
                  className="inline-flex min-h-12 items-center rounded-full bg-inverse px-8 py-4 text-lg font-bold text-on-inverse"
                >
                  {t.cta.seeDemo}
                </Link>
              )}
              {sandbox && (
                <Link href={`/${locale}/demo`} className="py-2 font-bold underline decoration-2 underline-offset-4">
                  {t.cta.readOnly}
                </Link>
              )}
            </div>
            <p className="mt-5 max-w-[27ch] text-sm font-medium">{sandbox ? t.landing.demoNote : t.cta.sandboxOffline}</p>
          </div>
          <div className="relative mt-6 h-[30rem] xl:absolute xl:inset-y-0 xl:right-[min(0px,calc((80rem-100vw)/2))] xl:mt-0 xl:h-auto xl:w-[44rem]">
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

      {/* The product: a bill goes in, a figure comes out, a lender receives it. */}
      <section id="how" className="violet scroll-mt-14 overflow-hidden">
        <div className="mx-auto grid max-w-7xl gap-14 px-5 pt-20 sm:px-8 lg:grid-cols-[1.1fr_1fr] lg:gap-10 lg:pt-24">
          <div className="lg:pb-24">
            <h2 className="max-w-[12ch] text-[clamp(2.7rem,11vw,5rem)] leading-[0.95]">{t.landing.stepsTitle}</h2>
            <ol className="mt-12 space-y-8">
              {t.landing.steps.map((s, i) => (
                <li key={s.title} className="grid grid-cols-[3.25rem_1fr] gap-4">
                  <span className="figure flex h-13 w-13 items-center justify-center rounded-full bg-inverse text-2xl text-on-inverse" aria-hidden>
                    {i + 1}
                  </span>
                  <div>
                    <h3 className="text-2xl font-bold leading-tight tracking-[-0.02em]">{s.title}</h3>
                    <p className="mt-1.5 max-w-[34ch] text-lg leading-snug">{s.body}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
          <div className="relative mx-auto h-[35rem] w-full max-w-[34rem] lg:h-auto lg:min-h-[40rem]">
            <Image
              src="/samples/synthetic-electricity-photo-2026.jpg"
              alt={t.landing.sampleAlt}
              width={864}
              height={1152}
              sizes="280px"
              className="absolute left-0 top-24 w-[46%] -rotate-12 border-8 border-white lg:top-44"
            />
            <div className="absolute right-0 top-0 w-[19rem] max-w-[84%] rotate-6 rounded-[3.2rem] bg-[#12072f] p-3 lg:right-4 lg:w-[23rem]">
              <div className="sheet min-h-[44rem] rounded-[2.5rem] bg-surface px-5 pt-10 lg:px-6">
                <p className="font-semibold">{t.landing.phone.hello}</p>
                <p className="figure whitespace-nowrap text-[2.2rem] leading-tight lg:text-[2.85rem]">
                  {money(report.affordableQuota, LUCIA.currency, locale)}
                </p>
                <p className="font-semibold">{t.landing.phone.month}</p>
                <div data-reveal className="mt-6">
                  <MoneyBar report={report} currency={LUCIA.currency} />
                </div>
                <p className="mt-6 rounded bg-raised p-4 text-lg font-bold leading-tight">{t.landing.trail.onTimeCount(onTime, total)}</p>
                <p className="mt-3 rounded-full bg-[#5b2be0] px-4 py-3.5 text-center font-bold text-white">{t.landing.phone.share}</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* The evidence behind the figure */}
      <section className="mx-auto grid max-w-7xl gap-10 px-5 py-20 sm:px-8 lg:grid-cols-[1fr_38rem] lg:items-center lg:py-28">
        <div>
          <h2 className="max-w-[11ch] text-[clamp(2.4rem,9vw,4rem)] leading-[0.98]">{t.landing.trailTitle}</h2>
          <p className="mt-6 max-w-[34ch] text-xl leading-snug">{t.landing.trailLead}</p>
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
      </section>

      {/* Who it is for, as a street poster */}
      <section className="poster overflow-hidden">
        <div className="mx-auto max-w-7xl px-5 pt-16 sm:px-8 lg:pt-20">
          <h2 className="shout text-[clamp(3.2rem,16.6vw,14.4rem)]">
            <span className="block whitespace-nowrap text-white">{t.landing.people.shout[0]} </span>
            <span className="block whitespace-nowrap">{t.landing.people.shout[1]}</span>
          </h2>
          <div className="grid lg:grid-cols-[1fr_auto] lg:gap-10">
            <div className="pb-4 pt-8 lg:pb-16 lg:pt-12">
              <p className="max-w-[34ch] text-xl font-semibold leading-snug sm:text-2xl">{t.landing.people.title}</p>
              <ul className="mt-8 grid max-w-3xl gap-5 sm:grid-cols-3">
                {t.landing.people.items.map((p) => (
                  <li key={p.title} className="border-t-2 border-ink pt-3">
                    <h3 className="text-lg font-bold leading-tight">{p.title}</h3>
                    <p className="mt-1 leading-snug">{p.body}</p>
                  </li>
                ))}
              </ul>
              <p className="mt-8 text-sm font-medium">{t.landing.people.aiNote}</p>
            </div>
            <Image
              src="/people/rider-cut.webp"
              alt={t.landing.people.items[1]!.alt}
              width={731}
              height={624}
              sizes="(min-width: 1024px) 560px, 92vw"
              className="mx-auto w-full max-w-[34rem] self-end lg:-mt-10"
            />
          </div>
        </div>
      </section>

      {/* The lender's side */}
      <section className="carbon">
        <div className="mx-auto grid max-w-7xl gap-10 px-5 py-20 sm:px-8 lg:grid-cols-[1.1fr_1fr] lg:items-center lg:gap-16 lg:py-28">
          <div>
            <h2 className="max-w-[15ch] text-[clamp(2.3rem,8.6vw,3.8rem)] leading-[0.98] text-lender">{t.landing.lender.title}</h2>
            <div className="mt-10 grid gap-8 sm:grid-cols-2">
              {(
                [
                  [t.landing.lender.sees, t.landing.lender.seesItems],
                  [t.landing.lender.never, t.landing.lender.neverItems],
                ] as const
              ).map(([title, items]) => (
                <div key={title}>
                  <h3 className="border-b-2 border-lender pb-2 text-2xl font-bold">{title}</h3>
                  <ul className="mt-4 space-y-3 text-lg leading-snug">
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
            sizes="(min-width: 1024px) 560px, 92vw"
            className="w-full rounded-[2rem]"
          />
        </div>
      </section>

      {/* The question every lender asks, answered with its limit */}
      <section className="mx-auto grid max-w-7xl gap-10 px-5 py-20 sm:px-8 lg:grid-cols-[1fr_1.4fr] lg:py-28">
        <h2 className="max-w-[10ch] text-[clamp(2.4rem,9vw,4rem)] leading-[0.98]">{t.landing.trust.title}</h2>
        <dl className="border-t-2 border-ink">
          {t.landing.trust.items.map((x) => (
            <div key={x.q} className="grid gap-1 border-b border-line py-5 sm:grid-cols-2 sm:gap-8">
              <dt className="text-xl font-bold leading-snug">{x.q}</dt>
              <dd className="text-lg leading-snug">{x.a}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section className="sun">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-8 px-5 py-20 sm:px-8">
          <h2 className="max-w-[13ch] text-[clamp(2.6rem,10vw,4.6rem)] leading-[0.95]">{t.landing.closing}</h2>
          <div>
            {sandbox ? (
              <StartDemoButton />
            ) : (
              <Link href={`/${locale}/demo`} className="inline-flex min-h-12 items-center rounded-full bg-inverse px-8 py-4 text-lg font-bold text-on-inverse">
                {t.cta.seeDemo}
              </Link>
            )}
          </div>
        </div>
      </section>
    </main>
  );
}
