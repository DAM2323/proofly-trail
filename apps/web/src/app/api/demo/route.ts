import { NextResponse } from "next/server";
import { localeFromRequest } from "@/i18n/config";
import { sandboxEnabled } from "@/server/deployment";
import { assertSameOrigin, errorResponse } from "@/server/http";
import { startDemo } from "@/server/services";
import { SESSION_COOKIE, sessionCookieOptions, sessionValue } from "@/server/session";

/** One-click demo: creates an isolated synthetic account and signs the visitor in. */
export async function POST(req: Request) {
  try {
    assertSameOrigin(req);
    const locale = localeFromRequest(req);
    // Without a shared database the session would not survive the redirect; show the read-only report.
    if (!sandboxEnabled()) return NextResponse.redirect(new URL(`/${locale}/demo`, req.url), 303);
    const user = await startDemo();
    const res = NextResponse.redirect(new URL(`/${locale}/app`, req.url), 303);
    res.cookies.set(SESSION_COOKIE, sessionValue(user.id), sessionCookieOptions);
    return res;
  } catch (err) {
    return errorResponse(err, req);
  }
}
