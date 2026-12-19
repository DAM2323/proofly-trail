import Link from "next/link";
import { getT } from "@/i18n/server";
import { LangSwitch } from "./lang-switch";
import { Logo } from "./logo";
import { ThemeToggle } from "./theme";

/** Top bar shared by every page. `children` adds page-specific links or badges. */
export async function SiteHeader({ children }: { children?: React.ReactNode }) {
  const { t, locale } = await getT();
  return (
    <header className="sticky top-0 z-30 border-b border-line/70 bg-paper/85 backdrop-blur-md print:static print:border-0">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-5 py-3 sm:px-8">
        <Logo href={`/${locale}`} label={t.common.home} />
        <div className="flex items-center gap-2 sm:gap-3 print:hidden">
          {children}
          <LangSwitch />
          <ThemeToggle />
        </div>
      </div>
    </header>
  );
}

export function NavLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link href={href} className="hidden rounded-full px-3 py-1.5 text-sm text-muted transition-colors hover:bg-raised hover:text-ink md:inline-flex">
      {children}
    </Link>
  );
}
