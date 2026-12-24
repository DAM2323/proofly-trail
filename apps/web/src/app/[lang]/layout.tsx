import type { Metadata } from "next";
import { IBM_Plex_Mono, Instrument_Sans } from "next/font/google";
import { OfflineBanner } from "@/components/offline-banner";
import { PrintPrep } from "@/components/print-prep";
import { SiteFooter } from "@/components/site-footer";
import { RevealObserver } from "@/components/motion/reveal-observer";
import { THEME_SCRIPT } from "@/components/theme";
import { LocaleProvider } from "@/i18n/client";
import { LOCALES } from "@/i18n/config";
import { getT } from "@/i18n/server";
import "../globals.css";

// Both fonts are under the SIL Open Font License.
const sans = Instrument_Sans({
  variable: "--font-instrument",
  subsets: ["latin"],
  display: "swap",
});
const mono = IBM_Plex_Mono({
  variable: "--font-plex-mono",
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  display: "swap",
});

export function generateStaticParams() {
  return LOCALES.map((lang) => ({ lang }));
}

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getT();
  return {
    title: t.meta.title,
    description: t.meta.description,
    alternates: { languages: { en: "/en", es: "/es" } },
  };
}

export default async function RootLayout({ children }: LayoutProps<"/[lang]">) {
  const { locale } = await getT();
  return (
    <html lang={locale} className={`${sans.variable} ${mono.variable} h-full antialiased`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body className="flex min-h-full flex-col">
        <LocaleProvider locale={locale}>
          <OfflineBanner />
          <div className="flex-1">{children}</div>
          <SiteFooter />
          <RevealObserver />
          <PrintPrep />
        </LocaleProvider>
      </body>
    </html>
  );
}
