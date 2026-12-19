import { NextResponse } from "next/server";
import { localeFromRequest } from "@/i18n/config";
import { SESSION_COOKIE } from "@/server/session";

export async function POST(req: Request) {
  const res = NextResponse.redirect(new URL(`/${localeFromRequest(req)}`, req.url), 303);
  res.cookies.delete(SESSION_COOKIE);
  return res;
}
