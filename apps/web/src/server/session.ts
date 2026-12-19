import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { serverEnv } from "./env";

export const SESSION_COOKIE = "pt_session";
const MAX_AGE_SECONDS = 60 * 60 * 24 * 7;

const sign = (userId: string) => createHmac("sha256", serverEnv().sessionSecret).update(userId).digest("base64url");

export function sessionValue(userId: string): string {
  return `${userId}.${sign(userId)}`;
}

export function verifySessionValue(value: string | undefined): string | null {
  if (!value) return null;
  const i = value.lastIndexOf(".");
  if (i <= 0) return null;
  const userId = value.slice(0, i);
  const given = Buffer.from(value.slice(i + 1));
  const expected = Buffer.from(sign(userId));
  return given.length === expected.length && timingSafeEqual(given, expected) ? userId : null;
}

export const sessionCookieOptions = {
  httpOnly: true,
  sameSite: "lax" as const,
  secure: process.env.NODE_ENV === "production",
  path: "/",
  maxAge: MAX_AGE_SECONDS,
};

/** The signed-in user id, or null. */
export async function currentUserId(): Promise<string | null> {
  return verifySessionValue((await cookies()).get(SESSION_COOKIE)?.value);
}
