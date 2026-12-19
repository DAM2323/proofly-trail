import "server-only";
import type { AiProvider } from "@proofly/extract";
import { LUCIA } from "@proofly/demo-data";

/**
 * Local end-to-end test double. Enabled only with PROOFLY_E2E_FIXTURE_AI=1 and
 * never on Vercel. It returns the persona's electricity history in the model's
 * output format, so the upload pipeline can be tested without an API key.
 */
export function fixtureProviderIfEnabled(): AiProvider | null {
  if (process.env.PROOFLY_E2E_FIXTURE_AI !== "1") return null;
  if (process.env.VERCEL) throw new Error("The E2E fixture AI provider must never run on Vercel");
  const bills = LUCIA.input.billPayments.filter((b) => b.kind === "electricity");
  return {
    id: "e2e-fixture",
    model: "fixture",
    generateJson: async (req) =>
      req.files?.length
        ? { documentKind: "utility_bill", currency: "PEN", transactions: [], bills, confidence: 0.95, notes: ["Account holder Lucia Example"] }
        : { summary: "Your affordable installment is PEN 597.61 a month.", steps: [] },
    generateText: async () => "",
  };
}
