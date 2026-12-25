import { describe, expect, it, vi } from "vitest";
import {
  AiProviderError,
  createProvider,
  extractDocument,
  ExtractionError,
  GeminiProvider,
  hashCounterparty,
  normalizeName,
  redactLabel,
  type AiProvider,
} from "./index";

const SECRET = "test-secret-0123456789";
const PDF = { mimeType: "application/pdf", base64: Buffer.from("%PDF-1.4 synthetic").toString("base64") };

/** Synthetic model output. The names below are invented. */
const goodOutput = () => ({
  documentKind: "wallet_statement",
  currency: "PEN",
  transactions: [
    { date: "2026-11-28", amount: 1800, direction: "in", category: "income", counterparty: "Rosa Quispe Mamani", label: "Transfer from Rosa Quispe" },
    { date: "2026-11-05", amount: 650, direction: "out", category: "rent", counterparty: null, label: "Rent November" },
  ],
  bills: [{ kind: "rent", dueDate: "2026-11-05", paidDate: "2026-11-05", amount: 650 }],
  confidence: 0.92,
  notes: ["Second page of Rosa Quispe Mamani statement is blurry"],
});

const fakeProvider = (output: unknown): AiProvider => ({
  id: "fake",
  model: "fake-1",
  generateJson: vi.fn(async () => output),
  generateText: vi.fn(async () => ""),
});

describe("bill numbers", () => {
  const bill = (month: string, reference?: string | null) => ({ kind: "electricity", dueDate: `2026-${month}-20`, paidDate: null, amount: 80, reference });
  const read = (bills: unknown[]) => extractDocument(fakeProvider({ ...goodOutput(), bills }), PDF, { hashSecret: SECRET });

  it("keeps only a keyed hash of the number", async () => {
    const r = await read([bill("11", "F001-000123")]);
    expect(r.bills[0]!.referenceHash).toMatch(/^[0-9a-f]{64}$/);
    expect(JSON.stringify(r)).not.toContain("000123");
  });

  it("ignores an account number repeated on every row, and a missing number", async () => {
    const r = await read([bill("10", "EL-000"), bill("11", "EL-000"), bill("09", null), bill("08"), bill("07", "--")]);
    expect(r.bills.map((b) => b.referenceHash)).toEqual([null, null, null, null, null]);
  });
});

describe("privacy", () => {
  it("normalises names before hashing so spelling variants match", () => {
    expect(normalizeName("  José   PÉREZ-López ")).toBe("jose perez lopez");
    expect(hashCounterparty("José Pérez", SECRET)).toBe(hashCounterparty("jose  perez", SECRET));
  });

  it("produces a keyed hash that changes with the secret and never contains the name", () => {
    const h = hashCounterparty("Rosa Quispe", SECRET);
    expect(h).toMatch(/^[0-9a-f]{64}$/);
    expect(h).not.toBe(hashCounterparty("Rosa Quispe", `${SECRET}x`));
  });

  it("refuses a short secret and an empty name", () => {
    expect(() => hashCounterparty("Rosa", "short")).toThrow();
    expect(() => hashCounterparty("  ", SECRET)).toThrow();
  });

  it("redacts the counterparty and each of its words from labels", () => {
    expect(redactLabel("Yape from ROSA quispe", "Rosa Quispe Mamani")).not.toMatch(/rosa|quispe/i);
  });
});

describe("extractDocument", () => {
  it("returns sanitised data with no counterparty name anywhere", async () => {
    const r = await extractDocument(fakeProvider(goodOutput()), { ...PDF, kindHint: "wallet_statement" }, { hashSecret: SECRET });
    expect(r.transactions).toHaveLength(2);
    expect(r.transactions[0]!.counterpartyHash).toMatch(/^[0-9a-f]{64}$/);
    expect(r.transactions[1]!.counterpartyHash).toBeNull();
    expect(JSON.stringify(r)).not.toMatch(/rosa|quispe|mamani/i);
    expect(r.warnings).toEqual([]);
    expect(r.provider).toBe("fake");
  });

  it("warns when the document kind differs from the user's label or confidence is low", async () => {
    const r = await extractDocument(fakeProvider({ ...goodOutput(), confidence: 0.3 }), { ...PDF, kindHint: "payslip" }, { hashSecret: SECRET });
    expect(r.warnings).toHaveLength(2);
  });

  it.each([
    ["a negative amount", (o: ReturnType<typeof goodOutput>) => (o.transactions[0]!.amount = -1)],
    ["an impossible date", (o: ReturnType<typeof goodOutput>) => (o.transactions[0]!.date = "2026-02-30")],
    ["an unknown category", (o: ReturnType<typeof goodOutput>) => ((o.transactions[0] as { category: string }).category = "salary")],
    ["a lowercase currency", (o: ReturnType<typeof goodOutput>) => (o.currency = "pen")],
    ["a confidence above 1", (o: ReturnType<typeof goodOutput>) => (o.confidence = 7)],
    ["a missing key", (o: ReturnType<typeof goodOutput>) => delete (o as Partial<typeof o>).bills],
  ])("rejects model output with %s", async (_name, mutate) => {
    const o = goodOutput();
    mutate(o);
    await expect(extractDocument(fakeProvider(o), PDF, { hashSecret: SECRET })).rejects.toBeInstanceOf(ExtractionError);
  });

  it("accepts the object wrapped in a one-item array, and rejects any other array", async () => {
    const r = await extractDocument(fakeProvider([goodOutput()]), PDF, { hashSecret: SECRET });
    expect(r.transactions).toHaveLength(2);
    await expect(extractDocument(fakeProvider([goodOutput(), goodOutput()]), PDF, { hashSecret: SECRET })).rejects.toBeInstanceOf(ExtractionError);
    await expect(extractDocument(fakeProvider([]), PDF, { hashSecret: SECRET })).rejects.toBeInstanceOf(ExtractionError);
  });

  it("rejects unsupported file types before calling the model", async () => {
    const p = fakeProvider(goodOutput());
    await expect(extractDocument(p, { mimeType: "text/html", base64: "" }, { hashSecret: SECRET })).rejects.toBeInstanceOf(ExtractionError);
    expect(p.generateJson).not.toHaveBeenCalled();
  });
});

describe("GeminiProvider", () => {
  const okResponse = (text: string) => new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text }] } }] }), { status: 200 });

  it("sends the key in a header, the file inline and asks for JSON", async () => {
    const fetchImpl = vi.fn(async () => okResponse('{"a":1}'));
    const g = new GeminiProvider({ apiKey: "k", model: "m-1", fetchImpl: fetchImpl as unknown as typeof fetch });
    await expect(g.generateJson({ system: "s", prompt: "p", files: [{ mimeType: "image/png", base64: "AAA" }] })).resolves.toEqual({ a: 1 });
    const [url, init] = fetchImpl.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("https://generativelanguage.googleapis.com/v1beta/models/m-1:generateContent");
    expect(url).not.toContain("k=");
    expect((init.headers as Record<string, string>)["x-goog-api-key"]).toBe("k");
    const body = JSON.parse(init.body as string);
    expect(body.contents[0].parts[0]).toEqual({ inline_data: { mime_type: "image/png", data: "AAA" } });
    expect(body.generationConfig.responseMimeType).toBe("application/json");
  });

  it("surfaces API errors and invalid JSON as AiProviderError", async () => {
    const err = new GeminiProvider({ apiKey: "k", fetchImpl: (async () => new Response('{"error":{"message":"quota"}}', { status: 429 })) as typeof fetch });
    await expect(err.generateText({ system: "s", prompt: "p" })).rejects.toMatchObject({ name: "AiProviderError", status: 429 });
    const bad = new GeminiProvider({ apiKey: "k", fetchImpl: (async () => okResponse("not json")) as typeof fetch });
    await expect(bad.generateJson({ system: "s", prompt: "p" })).rejects.toBeInstanceOf(AiProviderError);
  });

  it("retries once on a temporary overload, and does not retry a quota error", async () => {
    const busy = () => new Response('{"error":{"message":"high demand"}}', { status: 503 });
    const flaky = vi.fn().mockResolvedValueOnce(busy()).mockResolvedValueOnce(okResponse("hello"));
    const p = new GeminiProvider({ apiKey: "k", retryDelayMs: 0, fetchImpl: flaky as unknown as typeof fetch });
    await expect(p.generateText({ system: "s", prompt: "p" })).resolves.toBe("hello");
    expect(flaky).toHaveBeenCalledTimes(2);

    const down = vi.fn(async () => busy());
    const q = new GeminiProvider({ apiKey: "k", retryDelayMs: 0, fetchImpl: down as unknown as typeof fetch });
    await expect(q.generateText({ system: "s", prompt: "p" })).rejects.toMatchObject({ status: 503 });
    expect(down).toHaveBeenCalledTimes(2);

    const quota = vi.fn(async () => new Response('{"error":{"message":"quota"}}', { status: 429 }));
    const r = new GeminiProvider({ apiKey: "k", retryDelayMs: 0, fetchImpl: quota as unknown as typeof fetch });
    await expect(r.generateText({ system: "s", prompt: "p" })).rejects.toMatchObject({ status: 429 });
    expect(quota).toHaveBeenCalledTimes(1);
  });

  it("refuses to start without a key", () => {
    expect(() => createProvider({})).toThrow(AiProviderError);
    expect(() => createProvider({ AI_PROVIDER: "nope", GEMINI_API_KEY: "k" })).toThrow(/Unknown AI_PROVIDER/);
    expect(createProvider({ GEMINI_API_KEY: "k" }).id).toBe("gemini");
  });
});
