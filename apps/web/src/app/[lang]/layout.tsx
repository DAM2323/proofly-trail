import type { Metadata } from "next";
import { Archivo, Instrument_Sans } from "next/font/google";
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
const display = Archivo({
  variable: "--font-archivo",
  subsets: ["latin"],
  axes: ["wdth"],
  display: "swap",
});

export function generateStaticParams() {
  return LOCALES.map((lang) => ({ lang }));
}

export async function generateMetadata(): Promise<Metadata> {
  const { t, locale } = await getT();
  const image = { url: `/brand/og-${locale}.jpg`, width: 1200, height: 630, alt: t.meta.title };
  return {
    metadataBase: new URL("https://proofly-trail.vercel.app"),
    title: t.meta.title,
    description: t.meta.description,
    alternates: { languages: { en: "/en", es: "/es" } },
    openGraph: { type: "website", siteName: "Proofly Trail", title: t.meta.title, description: t.meta.description, locale: locale === "es" ? "es_PE" : "en_US", images: [image] },
    twitter: { card: "summary_large_image", title: t.meta.title, description: t.meta.description, images: [image.url] },
  };
}

export default async function RootLayout({ children }: LayoutProps<"/[lang]">) {
  const { locale } = await getT();
  return (
    <html lang={locale} className={`${sans.variable} ${display.variable} h-full antialiased`} suppressHydrationWarning>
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
