import { SCHEMA_SQL } from "./schema";

export type Row = Record<string, unknown>;

/** Minimal SQL surface shared by both drivers. Always use $1, $2 parameters, never string concatenation. */
export interface Db {
  readonly kind: "postgres" | "pglite";
  query<T extends Row = Row>(text: string, params?: unknown[]): Promise<T[]>;
  /** Runs fn inside a transaction. */
  tx<R>(fn: (db: Db) => Promise<R>): Promise<R>;
  close(): Promise<void>;
}

async function createPostgres(url: string): Promise<Db> {
  const { default: postgres } = await import("postgres");
  // prepare:false keeps it compatible with connection poolers such as Supabase's (session mode, port 5432, is the tested setup).
  // On Vercel many short-lived instances share the pooler's client limit, so each keeps one connection and lets it go quickly.
  const serverless = Boolean(process.env.VERCEL);
  const sql = postgres(url, { prepare: false, max: serverless ? 1 : 3, idle_timeout: serverless ? 5 : 20, connect_timeout: 15, onnotice: () => {} });
  type Unsafe = { unsafe: (text: string, params?: never[]) => PromiseLike<unknown> };
  const wrap = (s: Unsafe): Db => ({
    kind: "postgres",
    query: async <T extends Row>(text: string, params: unknown[] = []) =>
      (await s.unsafe(text, params as never[])) as unknown as T[],
    tx: async (fn) => (await sql.begin((t) => fn(wrap(t as unknown as Unsafe)))) as never,
    close: async () => sql.end({ timeout: 5 }),
  });
  return wrap(sql as unknown as Unsafe);
}

async function createPglite(): Promise<Db> {
  const { PGlite } = await import("@electric-sql/pglite");
  const pg = new PGlite();
  const wrap = (q: Pick<InstanceType<typeof PGlite>, "query">): Db => ({
    kind: "pglite",
    query: async <T extends Row>(text: string, params: unknown[] = []) => (await q.query<T>(text, params)).rows,
    tx: async (fn) => pg.transaction((t) => fn(wrap(t))),
    close: async () => pg.close(),
  });
  return wrap(pg);
}

/**
 * Opens the database and makes sure the schema exists.
 * With DATABASE_URL: a real Postgres (for example Supabase). Without it: an
 * embedded, in-memory PGlite that lives as long as the server process.
 */
export async function openDb(databaseUrl?: string): Promise<Db> {
  const db = databaseUrl ? await createPostgres(databaseUrl) : await createPglite();
  await applySchema(db);
  return db;
}

async function applySchema(db: Db): Promise<void> {
  // The schema is idempotent. Split on statement boundaries outside of DO $$ blocks.
  for (const stmt of splitSql(SCHEMA_SQL)) await db.query(stmt);
}

/** Splits a SQL script into statements, keeping $$-quoted blocks intact and dropping comments. */
export function splitSql(script: string): string[] {
  const out: string[] = [];
  let buf = "";
  let inDollar = false;
  for (const rawLine of script.split("\n")) {
    const line = inDollar ? rawLine : rawLine.replace(/--.*$/, "");
    const dollars = (line.match(/\$\$/g) ?? []).length;
    if (dollars % 2 === 1) inDollar = !inDollar;
    buf += `${line}\n`;
    if (!inDollar && line.trimEnd().endsWith(";")) {
      const s = buf.trim();
      if (s && s !== ";") out.push(s);
      buf = "";
    }
  }
  if (buf.trim()) out.push(buf.trim());
  return out;
}
