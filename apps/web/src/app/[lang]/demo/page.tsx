import { computeReport } from "@proofly/engine";
import { LUCIA } from "@proofly/demo-data";
import type { Metadata } from "next";
import { Suspense } from "react";
import { LoanSimulator } from "@/components/loan-simulator";
import { ReportView } from "@/components/report-view";
import { NavLink, SiteHeader } from "@/components/site-header";
import { StartDemoButton } from "@/components/start-demo";
import { SyntheticBadge } from "@/components/synthetic-badge";
import { getT } from "@/i18n/server";
import { sandboxEnabled } from "@/server/deployment";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getT();
  return { title: t.meta.demoTitle };
}

/** Shown when the visitor pressed the demo button but the sandbox could not start. */
async function Unavailable({ searchParams }: Pick<PageProps<"/[lang]/demo">, "searchParams">) {
  if (!(await searchParams).unavailable) return null;
  const { t } = await getT();
  return (
    <p role="status" className="border-b border-warn bg-warn-bg px-5 py-3 text-center text-sm font-medium text-warn">
      {t.cta.unavailable}
    </p>
  );
}

export default async function DemoPage({ searchParams }: PageProps<"/[lang]/demo">) {
  const { t, locale } = await getT();
  const persona = LUCIA;
  const report = computeReport(persona.input);
  const sandbox = sandboxEnabled();

  return (
    <main>
      <SiteHeader>
        <NavLink href={`/${locale}#how`}>{t.common.nav.how}</NavLink>
        {sandbox && <NavLink href={`/${locale}/app`}>{t.common.nav.app}</NavLink>}
      </SiteHeader>
      <Suspense>
        <Unavailable searchParams={searchParams} />
      </Suspense>

      <div className="mx-auto max-w-6xl space-y-14 px-5 py-10 sm:px-8 sm:py-14">
        <section data-reveal className="grid gap-8 lg:grid-cols-[1.3fr_1fr] lg:items-end">
          <div>
            <SyntheticBadge />
            <h1 className="mt-4 text-4xl font-bold tracking-[-0.04em] sm:text-5xl">{t.persona.displayName}</h1>
            <p className="mt-4 max-w-[62ch] leading-relaxed text-ink/75">{t.persona.story}</p>
            {sandbox && (
              <div className="mt-6">
                <StartDemoButton />
              </div>
            )}
          </div>
          <div>
            <p className="text-sm font-medium text-muted">{t.demo.documents}</p>
            <ul className="mt-3 space-y-2">
              {persona.documents.map((d) => (
                <li key={d.id} className="flex items-center justify-between gap-3 rounded-xl border border-line bg-surface px-4 py-2.5 text-sm">
                  <span className="font-medium">{t.persona.docs[d.id] ?? d.title}</span>
                  <span className="shrink-0 text-xs text-muted">{t.persona.period}</span>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section data-reveal style={{ "--d": "120ms" } as React.CSSProperties}>
          <h2 className="mb-5 text-2xl font-bold tracking-[-0.025em]">{t.demo.reportTitle}</h2>
          <ReportView report={report} currency={persona.currency} />
        </section>

        <section data-reveal className="rounded-2xl border border-line bg-surface p-6 sm:p-8">
          <h2 className="text-2xl font-bold tracking-[-0.025em]">{t.demo.tryTitle}</h2>
          <p className="mb-7 mt-1.5 text-sm text-muted">{t.demo.tryIntro}</p>
          <LoanSimulator affordableQuota={report.affordableQuota} currency={persona.currency} />
        </section>
      </div>
    </main>
  );
}
