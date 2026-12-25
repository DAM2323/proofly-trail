import { computeReport } from "@proofly/engine";
import { LUCIA } from "@proofly/demo-data";
import Image from "next/image";
import Link from "next/link";
import { PaymentTrail, type TrailRow } from "@/components/landing/payment-trail";
import { NavLink, SiteHeader } from "@/components/site-header";
import { StartDemoButton } from "@/components/start-demo";
import { getT } from "@/i18n/server";
import { monthLabel, monthShort } from "@/lib/format";
import { sandboxEnabled } from "@/server/deployment";

const PEOPLE = ["newcomer", "rider", "shop-owner"] as const;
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
      <SiteHeader>
        <NavLink href="#how">{t.common.nav.how}</NavLink>
        <NavLink href={`/${locale}/demo`}>{t.common.nav.demo}</NavLink>
        {sandbox && <NavLink href={`/${locale}/app`}>{t.common.nav.app}</NavLink>}
      </SiteHeader>

      {/* Hero: a full-bleed photo, then the real payment trail overlapping its edge */}
      <section className="relative isolate overflow-hidden bg-veil">
        <Image
          src="/people/hero.webp"
          alt={t.landing.heroAlt}
          fill
          priority
          quality={90}
          sizes="100vw"
          className="hero-zoom -z-20 object-cover object-[68%_center]"
        />
        <div
          className="absolute inset-0 -z-10 bg-gradient-to-b from-veil/75 via-veil/55 to-veil/30 lg:bg-gradient-to-r lg:from-veil/80 lg:via-veil/45 lg:to-veil/0"
          aria-hidden
        />
        <div className="mx-auto flex min-h-[min(78vh,720px)] max-w-6xl flex-col justify-center px-5 pb-16 pt-16 text-on-photo sm:px-8 lg:pb-20">
          <p className="rise label text-on-photo/80">{t.landing.eyebrow}</p>
          <h1 className="rise mt-4 max-w-[17ch] text-[2.5rem] font-semibold leading-[1.04] tracking-[-0.04em] sm:text-6xl lg:text-[4.25rem]">
            {t.landing.title}
          </h1>
          <p className="rise mt-6 max-w-[48ch] text-lg leading-relaxed text-on-photo/85" style={{ "--d": "120ms" } as React.CSSProperties}>
            {t.landing.lead}
          </p>
          <div className="rise mt-9 flex flex-wrap items-center gap-x-5 gap-y-3" style={{ "--d": "240ms" } as React.CSSProperties}>
            {sandbox ? (
              <>
                <StartDemoButton onPhoto />
                <Link
                  href={`/${locale}/demo`}
                  className="text-sm font-medium text-on-photo/90 underline decoration-on-photo/40 decoration-2 underline-offset-4 transition-colors hover:decoration-on-photo"
                >
                  {t.cta.readOnly}
                </Link>
              </>
            ) : (
              <Link
                href={`/${locale}/demo`}
                className="inline-flex min-h-12 items-center justify-center gap-2 rounded bg-on-photo px-6 py-3 text-sm font-semibold text-veil transition-transform hover:-translate-y-0.5"
              >
                {t.cta.seeDemo}
              </Link>
            )}
          </div>
          <p className="rise mt-4 max-w-[52ch] text-sm text-on-photo/70" style={{ "--d": "320ms" } as React.CSSProperties}>
            {sandbox ? t.landing.demoNote : t.cta.sandboxOffline}
          </p>
        </div>
      </section>
      <section className="mx-auto grid max-w-6xl gap-10 px-5 py-16 sm:px-8 lg:grid-cols-[1fr_36rem] lg:items-center lg:py-20">
        <div>
          <h2 data-reveal className="max-w-[18ch] text-3xl font-semibold tracking-[-0.03em] sm:text-4xl">
            {t.landing.trailTitle}
          </h2>
          <p data-reveal className="mt-4 max-w-[46ch] text-lg leading-relaxed text-muted">
            {t.landing.trailLead}
          </p>
          <ul className="mt-8 space-y-4">
            {t.landing.proof.map((x, i) => (
              <li
                key={x}
                data-reveal="left"
                className="flex items-center gap-3 text-lg font-medium tracking-[-0.01em]"
                style={{ "--d": `${i * 110}ms` } as React.CSSProperties}
              >
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-sm border-[1.5px] border-ink text-ink" aria-hidden>
                  <svg viewBox="0 0 20 20" className="h-4 w-4">
                    <path d="M5 10.5l3 3 7-7" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </span>
                {x}
              </li>
            ))}
          </ul>
        </div>
        <div data-reveal className="w-full">
          <div className="float">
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
        </div>
      </section>

      {/* Who it is for */}
      <section className="mx-auto max-w-6xl px-5 py-20 sm:px-8">
        <div data-reveal className="max-w-[60ch]">
          <h2 className="text-3xl font-semibold tracking-[-0.03em] sm:text-4xl">{t.landing.people.title}</h2>
          <p className="mt-4 leading-relaxed text-ink/75">{t.landing.people.body}</p>
        </div>
        <ul className="mt-12 grid gap-6 sm:grid-cols-3">
          {t.landing.people.items.map((p, i) => (
            <li key={p.title} data-reveal className="group" style={{ "--d": `${i * 120}ms` } as React.CSSProperties}>
              <div className="overflow-hidden rounded-2xl border border-line">
                <Image
                  src={`/people/${PEOPLE[i]}.webp`}
                  alt={p.alt}
                  width={864}
                  height={1080}
                  sizes="(min-width: 1152px) 360px, (min-width: 640px) 31vw, 92vw"
                  className="aspect-[4/5] w-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.04] dark:brightness-[0.88]"
                />
              </div>
              <h3 className="mt-4 text-lg font-semibold tracking-[-0.01em]">{p.title}</h3>
              <p className="mt-1 max-w-[36ch] text-[0.95rem] leading-relaxed text-ink/70">{p.body}</p>
            </li>
          ))}
        </ul>
        <p className="mt-8 text-xs text-muted">{t.landing.people.aiNote}</p>
      </section>

      {/* What goes in */}
      <section className="border-y border-line bg-surface">
        <div className="mx-auto grid max-w-6xl items-center gap-12 px-5 py-20 sm:px-8 lg:grid-cols-[1fr_1.1fr]">
          <div data-reveal="left">
            <h2 className="text-3xl font-semibold tracking-[-0.03em] sm:text-4xl">{t.landing.inputs.title}</h2>
            <p className="mt-4 max-w-[52ch] leading-relaxed text-ink/75">{t.landing.inputs.body}</p>
            <p className="mt-6 flex max-w-[52ch] gap-3 rounded border-l-4 border-ink bg-raised p-4 text-sm leading-relaxed text-ink">
              <svg viewBox="0 0 20 20" className="mt-0.5 h-5 w-5 shrink-0" aria-hidden>
                <path d="M10 2l6 2.5v4.6c0 4-2.6 7-6 8.9-3.4-1.9-6-4.9-6-8.9V4.5z" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
                <path d="M7.2 10l2 2 3.8-4" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
              {t.landing.inputs.privacy}
            </p>
          </div>
          <div data-reveal className="group relative mx-auto w-full max-w-xl pb-10 pr-10">
            <Image
              src="/samples/synthetic-electricity-photo-2026.jpg"
              alt={t.landing.inputs.imageAlt(t.landing.inputs.samples.electricity)}
              width={864}
              height={1152}
              sizes="(min-width: 1024px) 340px, 60vw"
              className="relative z-10 w-[64%] -rotate-2 rounded-2xl border border-line transition-transform duration-500 ease-out group-hover:-translate-x-2 group-hover:-rotate-4"
            />
            <Image
              src="/samples/synthetic-phone-photo-2026.jpg"
              alt={t.landing.inputs.imageAlt(t.landing.inputs.samples.phone)}
              width={864}
              height={1152}
              sizes="(min-width: 1024px) 300px, 50vw"
              className="absolute bottom-0 right-0 z-20 w-[54%] rotate-3 rounded-2xl border border-line transition-transform duration-500 ease-out group-hover:translate-x-3 group-hover:translate-y-2 group-hover:rotate-6"
            />
          </div>
        </div>
      </section>

      {/* How it works: a real sequence, so it is numbered and drawn as a trail */}
      <section id="how" className="mx-auto max-w-6xl scroll-mt-20 px-5 py-20 sm:px-8">
        <h2 data-reveal className="text-3xl font-semibold tracking-[-0.03em] sm:text-4xl">
          {t.landing.how.title}
        </h2>
        <div className="mt-12 grid gap-12 lg:grid-cols-[0.85fr_1.6fr] lg:items-start">
          <div data-reveal="left" className="overflow-hidden rounded-2xl border border-line lg:sticky lg:top-24">
            <Image
              src="/people/documents.webp"
              alt={t.landing.how.imageAlt}
              width={1448}
              height={1086}
              sizes="(min-width: 1024px) 400px, 92vw"
              className="w-full dark:brightness-[0.88]"
            />
          </div>
          <ol className="relative grid gap-x-10 gap-y-10 md:grid-cols-2">
            {t.landing.how.steps.map((s, i) => (
              <li key={s.title} data-reveal className="group relative pl-14" style={{ "--d": `${i * 110}ms` } as React.CSSProperties}>
                <span className="absolute left-0 top-0 flex h-10 w-10 items-center justify-center rounded-sm border-2 border-ink bg-paper text-sm font-semibold text-ink tabular transition-colors duration-300 group-hover:bg-inverse group-hover:text-on-inverse">
                  {i + 1}
                </span>
                {i < t.landing.how.steps.length - 1 && (
                  <span className="absolute left-[19px] top-11 h-[calc(100%-0.5rem)] rule border-l-2 md:hidden" aria-hidden />
                )}
                <h3 className="text-lg font-semibold tracking-[-0.01em]">{s.title}</h3>
                <p className="mt-1.5 max-w-[40ch] text-[0.95rem] leading-relaxed text-ink/70">{s.body}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* What the lender sees */}
      <section className="mx-auto max-w-6xl px-5 pb-20 sm:px-8">
        <div data-reveal="zoom" className="carbon rule overflow-hidden rounded border-[1.5px]">
          <div className="grid gap-10 p-8 sm:p-12 lg:grid-cols-[1fr_1fr_1fr]">
            <div>
              <h2 className="text-2xl font-semibold leading-tight tracking-[-0.03em] sm:text-3xl">{t.landing.lender.title}</h2>
              <Image
                src="/people/lender.webp"
                alt={t.landing.lender.imageAlt}
                width={1152}
                height={864}
                sizes="(min-width: 1024px) 320px, 88vw"
                className="mt-6 w-full rounded-2xl dark:brightness-[0.88]"
              />
            </div>
            <div>
              <p className="label">{t.landing.lender.sees}</p>
              <ul className="mt-3 space-y-3">
                {t.landing.lender.seesItems.map((x, i) => (
                  <li key={x} data-reveal className="flex gap-3 leading-snug" style={{ "--d": `${200 + i * 90}ms` } as React.CSSProperties}>
                    <span className="mt-1.5 h-2 w-2 shrink-0 bg-current" aria-hidden />
                    {x}
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <p className="label">{t.landing.lender.never}</p>
              <ul className="mt-3 space-y-3">
                {t.landing.lender.neverItems.map((x, i) => (
                  <li key={x} data-reveal className="flex gap-3 leading-snug" style={{ "--d": `${450 + i * 90}ms` } as React.CSSProperties}>
                    <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full border border-current opacity-80" aria-hidden />
                    <span className="opacity-80">{x}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </section>

      {/* Positioning and closing call to action */}
      <section className="mx-auto max-w-6xl px-5 pb-24 sm:px-8">
        <div data-reveal className="grid gap-8 lg:grid-cols-[1fr_auto] lg:items-end">
          <div>
            <h2 className="text-3xl font-semibold tracking-[-0.03em] sm:text-4xl">{t.landing.side.title}</h2>
            <p className="mt-4 max-w-[62ch] leading-relaxed text-ink/75">{t.landing.side.body}</p>
          </div>
          <div>
            {sandbox ? (
              <StartDemoButton />
            ) : (
              <Link
                href={`/${locale}/demo`}
                className="inline-flex min-h-12 items-center justify-center rounded bg-inverse px-6 py-3 text-sm font-semibold text-on-inverse transition-transform hover:-translate-y-0.5"
              >
                {t.cta.seeDemo}
              </Link>
            )}
          </div>
        </div>
      </section>
    </main>
  );
}
