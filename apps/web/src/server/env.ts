import "server-only";
import { randomBytes } from "node:crypto";

/**
 * Server configuration. With DATABASE_URL set, data is persistent and the
 * secrets are mandatory. Without it, the app runs on an in-memory database
 * that lives as long as the server process, and missing secrets are generated
 * per process, which is consistent with that lifetime.
 */
export interface ServerEnv {
  databaseUrl: string | undefined;
  persistent: boolean;
  sessionSecret: string;
  hashSecret: string;
  aiConfigured: boolean;
}

// Kept on globalThis: route handlers and pages are separate bundles in one process,
// and generated fallback secrets must be identical across them.
const g = globalThis as unknown as { __prooflyEnv?: ServerEnv };

function secret(name: string, persistent: boolean): string {
  const v = process.env[name];
  if (v && v.length >= 32) return v;
  if (persistent) throw new Error(`${name} must be set (at least 32 characters) when DATABASE_URL is set`);
  return randomBytes(32).toString("hex");
}

export function serverEnv(): ServerEnv {
  if (g.__prooflyEnv) return g.__prooflyEnv;
  const databaseUrl = process.env.DATABASE_URL || undefined;
  const persistent = Boolean(databaseUrl);
  g.__prooflyEnv = {
    databaseUrl,
    persistent,
    sessionSecret: secret("SESSION_SECRET", persistent),
    hashSecret: secret("COUNTERPARTY_HASH_SECRET", persistent),
    aiConfigured: Boolean(process.env.GEMINI_API_KEY) || (process.env.PROOFLY_E2E_FIXTURE_AI === "1" && !process.env.VERCEL),
  };
  return g.__prooflyEnv;
}
