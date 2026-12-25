import Link from "next/link";
import { getT } from "@/i18n/server";
import { LangSwitch } from "./lang-switch";
import { Logo } from "./logo";
import { ThemeToggle } from "./theme";

/** Top bar shared by every page. `children` adds page-specific links or badges. */
export async function SiteHeader({ children, sun = false }: { children?: React.ReactNode; sun?: boolean }) {
  const { t, locale } = await getT();
  return (
    <header className={`sticky top-0 z-30 print:static print:border-0 ${sun ? "sun" : "border-b border-line bg-paper"}`}>
      <div className={`mx-auto flex items-center justify-between gap-4 px-5 py-3 sm:px-8 ${sun ? "max-w-7xl" : "max-w-6xl"}`}>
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
    <Link href={href} className="hidden rounded-full px-3 py-1.5 text-sm font-semibold transition-colors hover:bg-raised md:inline-flex">
      {children}
    </Link>
  );
}
