import { NextResponse } from "next/server";
import { assertSameOrigin, errorResponse } from "@/server/http";
import { startDemo } from "@/server/services";
import { SESSION_COOKIE, sessionCookieOptions, sessionValue } from "@/server/session";

/** One-click demo: creates an isolated synthetic account and signs the visitor in. */
export async function POST(req: Request) {
  try {
    assertSameOrigin(req);
    const user = await startDemo();
    const res = NextResponse.redirect(new URL("/app", req.url), 303);
    res.cookies.set(SESSION_COOKIE, sessionValue(user.id), sessionCookieOptions);
    return res;
  } catch (err) {
    return errorResponse(err);
  }
}
