import Link from "next/link";
import { SiteHeader } from "@/components/site-header";
import { getT } from "@/i18n/server";

export default async function NotFound() {
  const { t, locale } = await getT();
  return (
    <main>
      <SiteHeader />
      <div className="mx-auto max-w-xl px-5 py-24 text-center">
        <h1 className="text-3xl font-bold tracking-[-0.03em]">{t.notFound.title}</h1>
        <p className="mt-3 text-muted">{t.notFound.body}</p>
        <Link
          href={`/${locale}`}
          className="mt-7 inline-flex min-h-12 items-center justify-center rounded bg-inverse px-6 py-3 text-sm font-semibold text-on-inverse"
        >
          {t.notFound.home}
        </Link>
      </div>
    </main>
  );
}
