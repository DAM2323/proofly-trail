"use client";

import Link from "next/link";
import { useLocale, useT } from "@/i18n/client";

/** Shown when a page fails, for example because the database cannot be reached. The demo report needs no database. */
export default function PageError({ retry }: { error: unknown; retry: () => void }) {
  const t = useT();
  const locale = useLocale();
  return (
    <main className="mx-auto max-w-xl px-5 py-24 text-center">
      <h1 className="text-3xl font-bold tracking-[-0.03em]">{t.pageError.title}</h1>
      <p className="mt-3 text-muted">{t.pageError.body}</p>
      <div className="mt-7 flex flex-wrap justify-center gap-3">
        <button onClick={() => retry()} className="min-h-12 rounded bg-inverse px-6 py-3 text-sm font-semibold text-on-inverse">
          {t.pageError.retry}
        </button>
        <Link href={`/${locale}/demo`} className="inline-flex min-h-12 items-center rounded border border-ink px-6 py-3 text-sm font-semibold">
          {t.cta.seeDemo}
        </Link>
      </div>
    </main>
  );
}
