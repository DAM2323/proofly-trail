import { NextResponse, type NextRequest } from "next/server";
import { LANG_COOKIE, LOCALES, pickLocale } from "@/i18n/config";

/** Sends paths without a language prefix (for example /demo or a shared /l/... link) to /en or /es, and remembers the language of prefixed paths. */
export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const prefix = LOCALES.find((l) => pathname === `/${l}` || pathname.startsWith(`/${l}/`));
  if (prefix) {
    // Remember the language being read, so an unprefixed link (such as a share link) opens in it too.
    // Only a page the visitor actually opens counts: background prefetches (such as the language switch's link) must not.
    if (request.headers.get("sec-fetch-dest") !== "document" || request.cookies.get(LANG_COOKIE)?.value === prefix) return;
    const res = NextResponse.next();
    res.cookies.set(LANG_COOKIE, prefix, { path: "/", maxAge: 31_536_000, sameSite: "lax" });
    return res;
  }
  const locale = pickLocale(request.cookies.get(LANG_COOKIE)?.value, request.headers.get("accept-language"));
  const url = request.nextUrl.clone();
  url.pathname = `/${locale}${pathname === "/" ? "" : pathname}`;
  return NextResponse.redirect(url);
}

export const config = {
  // Everything except API routes, Next internals and files with an extension (images, icons, samples).
  matcher: ["/((?!api|_next|.*\\..*).*)"],
};
