import type { Locale } from "@/i18n/config";

// Spanish uses the Peruvian convention (S/ 2,135.00), matching the demo persona's country.
const INTL: Record<Locale, string> = { en: "en-US", es: "es-PE" };

export function money(amount: number, currency: string, locale: Locale = "en"): string {
  return new Intl.NumberFormat(INTL[locale], { style: "currency", currency, minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(amount);
}

export function num(value: number, locale: Locale = "en"): string {
  return value.toLocaleString(INTL[locale]);
}

export function pct(ratio: number | null, locale: Locale = "en"): string {
  if (ratio === null) return locale === "es" ? "Faltan datos" : "Not enough data";
  return `${Math.round(ratio * 100)}%`;
}

const MONTHS: Record<Locale, string[]> = {
  en: ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"],
  es: ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"],
};

export function monthLabel(key: string, locale: Locale = "en"): string {
  return `${MONTHS[locale][Number(key.slice(5, 7)) - 1]} ${key.slice(0, 4)}`;
}

/** Short month name only, for compact charts. */
export function monthShort(key: string, locale: Locale = "en"): string {
  return MONTHS[locale][Number(key.slice(5, 7)) - 1]!;
}

/** Timestamps are shown in UTC so the server render and the browser agree. */
export function dateTime(iso: string, locale: Locale = "en"): string {
  return new Date(iso).toLocaleString(INTL[locale], { dateStyle: "medium", timeStyle: "short", timeZone: "UTC" }) + " UTC";
}
