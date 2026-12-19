import { GeminiProvider } from "./gemini";
import { AiProviderError, type AiProvider } from "./provider";

export type ProviderEnv = Record<string, string | undefined>;

/**
 * Builds the configured provider from environment variables.
 * AI_PROVIDER selects the adapter (default "gemini").
 */
export function createProvider(env: ProviderEnv): AiProvider {
  const id = (env.AI_PROVIDER ?? "gemini").toLowerCase();
  switch (id) {
    case "gemini":
      return new GeminiProvider({ apiKey: env.GEMINI_API_KEY ?? "", model: env.GEMINI_MODEL });
    default:
      throw new AiProviderError(`Unknown AI_PROVIDER "${id}"`);
  }
}
