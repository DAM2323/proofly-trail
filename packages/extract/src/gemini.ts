import { AiProviderError, type AiProvider, type JsonRequest, type TextRequest } from "./provider";

// gemini-2.5-flash is no longer offered to new API keys.
export const GEMINI_DEFAULT_MODEL = "gemini-3.5-flash-lite";
const BASE_URL = "https://generativelanguage.googleapis.com/v1beta";

export interface GeminiOptions {
  apiKey: string;
  model?: string;
  /** Injected for tests. Defaults to global fetch. */
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
  /** Wait before retrying a temporary failure. Injected as 0 in tests. */
  retryDelayMs?: number;
}

interface GeminiResponse {
  candidates?: { content?: { parts?: { text?: string }[] }; finishReason?: string }[];
  promptFeedback?: { blockReason?: string };
  error?: { message?: string };
}

/** Adapter for the Gemini API generateContent endpoint (REST, no SDK). */
export class GeminiProvider implements AiProvider {
  readonly id = "gemini";
  readonly model: string;
  private readonly apiKey: string;
  private readonly fetchImpl: typeof fetch;
  private readonly timeoutMs: number;
  private readonly retryDelayMs: number;

  constructor(opts: GeminiOptions) {
    if (!opts.apiKey) throw new AiProviderError("GEMINI_API_KEY is not set");
    this.apiKey = opts.apiKey;
    this.model = opts.model || GEMINI_DEFAULT_MODEL;
    this.fetchImpl = opts.fetchImpl ?? fetch;
    this.timeoutMs = opts.timeoutMs ?? 60_000;
    this.retryDelayMs = opts.retryDelayMs ?? 1500;
  }

  /** Retries once when the API reports a temporary overload (503) or an internal error (500). */
  private async call(body: unknown): Promise<string> {
    try {
      return await this.callOnce(body);
    } catch (err) {
      if (!(err instanceof AiProviderError) || (err.status !== 503 && err.status !== 500)) throw err;
      await new Promise((r) => setTimeout(r, this.retryDelayMs));
      return this.callOnce(body);
    }
  }

  private async callOnce(body: unknown): Promise<string> {
    const res = await this.fetchImpl(`${BASE_URL}/models/${encodeURIComponent(this.model)}:generateContent`, {
      method: "POST",
      headers: { "content-type": "application/json", "x-goog-api-key": this.apiKey },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(this.timeoutMs),
    });
    const data = (await res.json().catch(() => ({}))) as GeminiResponse;
    if (!res.ok) {
      // Never echo the request or key; the API message is enough to debug.
      throw new AiProviderError(`Gemini request failed (${res.status}): ${data.error?.message ?? res.statusText}`, res.status);
    }
    if (data.promptFeedback?.blockReason) throw new AiProviderError(`Gemini blocked the request: ${data.promptFeedback.blockReason}`);
    const text = data.candidates?.[0]?.content?.parts?.map((p) => p.text ?? "").join("") ?? "";
    if (!text) throw new AiProviderError(`Gemini returned no text (finishReason: ${data.candidates?.[0]?.finishReason ?? "unknown"})`);
    return text;
  }

  async generateJson(req: JsonRequest): Promise<unknown> {
    const parts: unknown[] = (req.files ?? []).map((f) => ({ inline_data: { mime_type: f.mimeType, data: f.base64 } }));
    parts.push({ text: req.prompt });
    const text = await this.call({
      systemInstruction: { parts: [{ text: req.system }] },
      contents: [{ role: "user", parts }],
      generationConfig: { responseMimeType: "application/json", temperature: 0 },
    });
    try {
      return JSON.parse(text);
    } catch {
      throw new AiProviderError("Gemini did not return valid JSON");
    }
  }

  async generateText(req: TextRequest): Promise<string> {
    return this.call({
      systemInstruction: { parts: [{ text: req.system }] },
      contents: [{ role: "user", parts: [{ text: req.prompt }] }],
      generationConfig: { temperature: 0.2 },
    });
  }
}
