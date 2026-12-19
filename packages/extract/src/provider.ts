/**
 * Provider-agnostic AI interface. Extraction and the explainer agent only talk
 * to this interface, so the vendor can be swapped by adding one adapter and
 * changing AI_PROVIDER.
 */
export interface InlineFile {
  mimeType: string;
  /** Base64-encoded bytes. */
  base64: string;
}

export interface JsonRequest {
  system: string;
  prompt: string;
  files?: InlineFile[];
}

export interface TextRequest {
  system: string;
  prompt: string;
}

export interface AiProvider {
  /** Short vendor id, e.g. "gemini". Stored with every result for traceability. */
  readonly id: string;
  /** Exact model name used. */
  readonly model: string;
  /** Returns the parsed JSON the model produced. Callers must validate it. */
  generateJson(req: JsonRequest): Promise<unknown>;
  generateText(req: TextRequest): Promise<string>;
}

export class AiProviderError extends Error {
  constructor(
    message: string,
    readonly status?: number,
  ) {
    super(message);
    this.name = "AiProviderError";
  }
}
