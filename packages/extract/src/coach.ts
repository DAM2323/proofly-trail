import { z } from "zod";
import type { AiProvider } from "./provider";

/** What the explainer agent is allowed to see: figures and rule outputs only, never names or raw rows. */
export interface CoachInput {
  currency: string;
  monthlyIncome: number;
  incomeStabilityPct: number;
  onTimePct: number | null;
  monthlyObligations: number;
  affordableQuota: number;
  monthsAnalysed: number;
  flags: string[];
  suggestions: { title: string; detail: string; quotaNow: number; quotaIf: number | null }[];
}

export const CoachOutputSchema = z.object({
  summary: z.string().min(1).max(600),
  steps: z
    .array(z.object({ title: z.string().min(1).max(120), why: z.string().min(1).max(400) }))
    .max(5),
});
export type CoachOutput = z.infer<typeof CoachOutputSchema>;

export class CoachGroundingError extends Error {
  constructor(readonly unknownNumbers: string[]) {
    super(`The explainer used numbers that are not in the report: ${unknownNumbers.join(", ")}`);
    this.name = "CoachGroundingError";
  }
}

export type CoachLanguage = "en" | "es";

const LANGUAGE: Record<CoachLanguage, string> = {
  en: "plain, warm, concise English (second person)",
  es: "plain, warm, concise Latin American Spanish, addressing the person as \"tú\"",
};

const system = (language: CoachLanguage) => `You are the explainer inside Proofly Trail, a tool that helps people without a credit history understand an affordability report built from their own bills and income.
Write for the person the report is about, in ${LANGUAGE[language]}.
Rules:
- Use only the figures given in the input. Never compute, estimate or invent a new number, percentage or date.
- Base every step on the "suggestions" list; you may reorder or merge them, never add new financial advice.
- Do not promise that any lender will approve a loan. Do not recommend specific lenders or products.
- Proofly Trail is not a lender and not a credit bureau; the installment is an estimate.
- Write every number exactly as it appears in the input: a dot as the decimal separator and no thousands separator.
Return JSON: {"summary": string (2 or 3 sentences), "steps": [{"title": string, "why": string}] (at most 5)}.`;

/** Every number a model may legitimately mention, in the forms it is likely to write them. */
function allowedNumbers(input: CoachInput): Set<string> {
  const vals: number[] = [
    input.monthlyIncome,
    input.incomeStabilityPct,
    input.monthlyObligations,
    input.affordableQuota,
    input.monthsAnalysed,
    ...(input.onTimePct === null ? [] : [input.onTimePct]),
    ...input.suggestions.flatMap((s) => [s.quotaNow, ...(s.quotaIf === null ? [] : [s.quotaIf, Math.round((s.quotaIf - s.quotaNow) * 100) / 100])]),
  ];
  const set = new Set<string>();
  for (const v of vals) {
    set.add(String(v));
    set.add(v.toFixed(2));
    set.add(String(Math.round(v)));
  }
  // Numbers that appear inside the suggestion texts themselves (for example "3 late bills").
  for (const s of input.suggestions) for (const m of `${s.title} ${s.detail}`.matchAll(/\d+(?:\.\d+)?/g)) set.add(m[0]);
  return set;
}

/** Throws CoachGroundingError if the text contains a number that is not in the input. */
export function checkGrounding(output: CoachOutput, input: CoachInput): void {
  const allowed = allowedNumbers(input);
  const text = [output.summary, ...output.steps.flatMap((s) => [s.title, s.why])].join(" ");
  const unknown = [...text.replace(/(\d),(\d{3})/g, "$1$2").matchAll(/\d+(?:\.\d+)?/g)]
    .map((m) => m[0])
    .filter((n) => !allowed.has(n) && !allowed.has(String(Number(n))));
  if (unknown.length) throw new CoachGroundingError([...new Set(unknown)]);
}

/**
 * Asks the AI provider for a plain-language explanation of the report and the
 * deterministic suggestions. The output is schema-validated and checked so that
 * it cannot introduce figures that the rules engine did not produce.
 */
export async function coachMessage(
  provider: AiProvider,
  input: CoachInput,
  language: CoachLanguage = "en",
): Promise<CoachOutput & { provider: string; model: string }> {
  const raw = await provider.generateJson({ system: system(language), prompt: `Input:\n${JSON.stringify(input, null, 2)}` });
  // Same tolerance as extraction: a single object wrapped in a one-item array.
  const parsed = CoachOutputSchema.parse(Array.isArray(raw) && raw.length === 1 ? raw[0] : raw);
  checkGrounding(parsed, input);
  return { ...parsed, provider: provider.id, model: provider.model };
}
