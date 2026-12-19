import { NextResponse, type NextRequest } from "next/server";
import { LANG_COOKIE, LOCALES, pickLocale } from "@/i18n/config";

/** Sends paths without a language prefix (for example /demo or a shared /l/... link) to /en or /es. */
export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const hasPrefix = LOCALES.some((l) => pathname === `/${l}` || pathname.startsWith(`/${l}/`));
  if (hasPrefix) return;
  const locale = pickLocale(request.cookies.get(LANG_COOKIE)?.value, request.headers.get("accept-language"));
  const url = request.nextUrl.clone();
  url.pathname = `/${locale}${pathname === "/" ? "" : pathname}`;
  return NextResponse.redirect(url);
}

export const config = {
  // Everything except API routes, Next internals and files with an extension (images, icons, samples).
  matcher: ["/((?!api|_next|.*\\..*).*)"],
};
