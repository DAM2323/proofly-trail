import "server-only";

/**
 * The interactive sandbox needs state shared by every request: a session
 * secret and a database. On a single long-lived server the in-memory
 * fallback provides both. On Vercel each route can run in its own short-lived
 * instance, so without DATABASE_URL a session started in one route is unknown
 * in the next. In that case the app offers the read-only demo instead of a
 * sandbox that would not work.
 */
export function sandboxEnabled(): boolean {
  return !(process.env.VERCEL && !process.env.DATABASE_URL);
}

export const SANDBOX_OFFLINE_NOTE =
  "The interactive sandbox is offline on this deployment until its database is connected. The read-only report shows the same engine output.";
