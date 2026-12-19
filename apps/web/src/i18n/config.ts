export const LOCALES = ["en", "es"] as const;
export type Locale = (typeof LOCALES)[number];
export const DEFAULT_LOCALE: Locale = "en";
export const LANG_COOKIE = "pt_lang";

export function hasLocale(value: string | undefined | null): value is Locale {
  return value === "en" || value === "es";
}

/** Saved choice first, then the browser language, then English. */
export function pickLocale(cookie: string | undefined, acceptLanguage: string | null): Locale {
  if (hasLocale(cookie)) return cookie;
  const first = (acceptLanguage ?? "").split(",")[0]?.trim().toLowerCase() ?? "";
  return first.startsWith("es") ? "es" : DEFAULT_LOCALE;
}

/** Locale of a request made by a page: its Referer path first, then the cookie and browser language. */
export function localeFromRequest(req: Request): Locale {
  const referer = req.headers.get("referer");
  if (referer) {
    try {
      const seg = new URL(referer).pathname.split("/")[1];
      if (hasLocale(seg)) return seg;
    } catch {
      // ignore a malformed Referer
    }
  }
  const cookie = /(?:^|;\s*)pt_lang=([a-z]{2})/.exec(req.headers.get("cookie") ?? "")?.[1];
  return pickLocale(cookie, req.headers.get("accept-language"));
}
