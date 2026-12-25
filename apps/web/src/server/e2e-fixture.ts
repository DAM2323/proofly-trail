import "server-only";
import type { AiProvider } from "@proofly/extract";
import { LUCIA } from "@proofly/demo-data";

/**
 * Local end-to-end test double. Enabled only with PROOFLY_E2E_FIXTURE_AI=1 and
 * never on Vercel. It returns the persona's electricity or phone history, by turns, in the model's
 * output format, so the upload pipeline can be tested without an API key.
 */
let uploads = 0;

export function fixtureProviderIfEnabled(): AiProvider | null {
  if (process.env.PROOFLY_E2E_FIXTURE_AI !== "1") return null;
  if (process.env.VERCEL) throw new Error("The E2E fixture AI provider must never run on Vercel");
  const bills = (kind: string) => LUCIA.input.billPayments.filter((b) => b.kind === kind);
  return {
    id: "e2e-fixture",
    model: "fixture",
    generateJson: async (req) =>
      req.files?.length
        ? { documentKind: "utility_bill", currency: "PEN", transactions: [], bills: bills(uploads++ % 2 ? "phone" : "electricity"), confidence: 0.95, notes: ["Account holder Lucia Example"] }
        : { summary: `Your affordable installment is PEN ${/"affordableQuota": ([\d.]+)/.exec(req.prompt)?.[1]} a month.`, steps: [] },
    generateText: async () => "",
  };
}
