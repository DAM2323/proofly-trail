"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense } from "react";
import { useLocale, useT } from "@/i18n/client";
import { LANG_COOKIE } from "@/i18n/config";

/**
 * Same page in the other language; the choice is remembered for links without a prefix.
 * On routes with a dynamic segment the path is only known at request time, so the
 * prerendered shell links to the other language's home until it streams in.
 */
export function LangSwitch() {
  const locale = useLocale();
  return (
    <Suspense fallback={<SwitchLink href={`/${locale === "en" ? "es" : "en"}`} />}>
      <CurrentPathSwitch />
    </Suspense>
  );
}

function CurrentPathSwitch() {
  const locale = useLocale();
  const pathname = usePathname() ?? `/${locale}`;
  const other = locale === "en" ? "es" : "en";
  return <SwitchLink href={pathname.replace(/^\/(en|es)(?=\/|$)/, `/${other}`)} />;
}

function SwitchLink({ href }: { href: string }) {
  const t = useT();
  const locale = useLocale();
  const other = locale === "en" ? "es" : "en";

  return (
    <Link
      href={href}
      hrefLang={other}
      lang={other}
      onClick={() => {
        document.cookie = `${LANG_COOKIE}=${other}; path=/; max-age=31536000; samesite=lax`;
      }}
      aria-label={`${t.common.language}: ${t.common.switchTo}`}
      title={t.common.switchTo}
      className="flex h-8 items-center rounded-full border border-line bg-surface px-3 text-xs font-semibold tracking-wide text-ink transition-colors hover:border-trail"
    >
      {t.common.switchToShort}
    </Link>
  );
}
