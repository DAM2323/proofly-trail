import "server-only";
import { createProvider, type AiProvider } from "@proofly/extract";
import { openDb, Repo } from "@proofly/store";
import { fixtureProviderIfEnabled } from "./e2e-fixture";
import { serverEnv } from "./env";

const globalForRepo = globalThis as unknown as { __prooflyRepo?: Promise<Repo> };

/** One repository per server process (also survives hot reload in development). */
export function getRepo(): Promise<Repo> {
  if (!globalForRepo.__prooflyRepo) {
    const env = serverEnv();
    globalForRepo.__prooflyRepo = openDb(env.databaseUrl)
      .then((db) => new Repo(db))
      .catch((err) => {
        globalForRepo.__prooflyRepo = undefined;
        throw err;
      });
  }
  return globalForRepo.__prooflyRepo;
}

export class AiNotConfiguredError extends Error {
  constructor() {
    super("AI is not configured on this deployment (GEMINI_API_KEY is missing).");
    this.name = "AiNotConfiguredError";
  }
}

export function getProvider(): AiProvider {
  const fixture = fixtureProviderIfEnabled();
  if (fixture) return fixture;
  if (!serverEnv().aiConfigured) throw new AiNotConfiguredError();
  return createProvider(process.env);
}
