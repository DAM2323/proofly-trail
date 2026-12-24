import { computeReport } from "@proofly/engine";
import { LUCIA } from "@proofly/demo-data";
import type { Metadata } from "next";
import { OfflineBanner } from "@/components/offline-banner";
import { ReportView } from "@/components/report-view";
import { SiteHeader } from "@/components/site-header";
import { SyntheticBadge } from "@/components/synthetic-badge";
import { getT } from "@/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getT();
  return {
    title: `${t.gallery.title} | Proofly Trail`,
    robots: { index: false, follow: false },
  };
}

function State({ name, children }: { name: string; children: React.ReactNode }) {
  return (
    <section className="rule border-t pt-5">
      <h2 className="label mb-4 text-muted">{name}</h2>
      {children}
    </section>
  );
}

/** Internal review page: every state of the main screens with synthetic test data. Reads nothing from the database. */
export default async function GalleryPage() {
  const { t } = await getT();
  const report = computeReport(LUCIA.input);
  return (
    <main>
      <SiteHeader />
      <div className="mx-auto max-w-6xl space-y-10 px-5 py-8 sm:px-8">
        <div>
          <SyntheticBadge />
          <h1 className="mt-3 text-3xl font-semibold tracking-[-0.03em] sm:text-4xl">{t.gallery.title}</h1>
          <p className="mt-2 max-w-[68ch] text-sm text-muted">{t.gallery.intro}</p>
        </div>

        <State name={t.gallery.empty}>
          <div className="grid gap-4 md:grid-cols-2">
            <div className="slip px-5 pt-5">
              <p className="font-semibold">{t.app.noReport}</p>
              <p className="mt-1 text-sm text-muted">{t.app.noDocs}</p>
            </div>
            <p className="rule rounded border-[1.5px] bg-surface p-5 text-sm text-muted">{t.app.noDecisions}</p>
          </div>
        </State>

        <State name={t.gallery.loading}>
          <p className="flex items-center gap-3 text-sm text-muted" role="status">
            <span className="h-4 w-4 animate-spin rounded-full border-2 border-ink border-t-transparent" aria-hidden />
            {t.app.loading}
          </p>
        </State>

        <State name={t.gallery.error}>
          <p role="alert" className="max-w-xl rounded border-l-4 border-warn bg-warn-bg p-4 text-sm text-warn">
            {t.gallery.errorSample}
          </p>
        </State>

        <State name={t.gallery.offline}>
          <OfflineBanner forceShow />
        </State>

        <State name={t.gallery.success}>
          <div className="max-w-xl rounded border-l-4 border-trail bg-mint p-4">
            <p className="text-sm font-semibold text-trail-dark">{t.share.created}</p>
            <code className="mt-2 block truncate rounded-sm bg-surface px-2.5 py-2 text-xs">https://example.invalid/es/l/synthetic-test-token</code>
          </div>
        </State>

        <State name={t.gallery.denied}>
          <div className="carbon rounded p-6 text-center">
            <span className="stamp-mark">{t.lender.copy}</span>
            <p className="mt-4 text-2xl font-semibold">{t.lender.invalid}</p>
            <p className="mt-2 text-sm">{t.lender.invalidBody}</p>
          </div>
        </State>

        <State name={t.gallery.report}>
          <ReportView report={report} currency={LUCIA.currency} />
        </State>

        <State name={t.gallery.carbon}>
          <div className="carbon rounded p-4 sm:p-6">
            <ReportView report={report} currency={LUCIA.currency} />
          </div>
        </State>
      </div>
    </main>
  );
}
