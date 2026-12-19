import { describe, expect, it, vi } from "vitest";
import { checkGrounding, coachMessage, CoachGroundingError, type AiProvider, type CoachInput } from "./index";

const input: CoachInput = {
  currency: "PEN",
  monthlyIncome: 2135,
  incomeStabilityPct: 95,
  onTimePct: 92,
  monthlyObligations: 875.32,
  affordableQuota: 597.61,
  monthsAnalysed: 6,
  flags: [],
  suggestions: [{ title: "Pay every bill by its due date", detail: "2 late and 0 unpaid bill(s) in the window lower your on-time rate.", quotaNow: 597.61, quotaIf: 603.83 }],
};

const provider = (out: unknown): AiProvider => ({ id: "fake", model: "fake-1", generateJson: vi.fn(async () => out), generateText: vi.fn() });

describe("explainer agent", () => {
  it("accepts output that only uses figures from the report", async () => {
    const out = {
      summary: "You can likely afford about PEN 597.61 a month. Your income of PEN 2,135 is very steady (95%).",
      steps: [{ title: "Pay every bill by its due date", why: "Your 2 late bills cost you. All on time would give PEN 603.83." }],
    };
    await expect(coachMessage(provider(out), input)).resolves.toMatchObject({ provider: "fake", steps: [{ title: "Pay every bill by its due date" }] });
  });

  it("rejects an invented number", () => {
    const out = { summary: "You could borrow PEN 15,000 easily.", steps: [] };
    expect(() => checkGrounding(out, input)).toThrow(CoachGroundingError);
  });

  it("rejects output that does not match the schema", async () => {
    await expect(coachMessage(provider({ summary: "", steps: "do better" }), input)).rejects.toThrow();
  });

  it("never sends names or raw transactions to the model", async () => {
    const p = provider({ summary: "ok", steps: [] });
    await coachMessage(p, input);
    const prompt = (p.generateJson as ReturnType<typeof vi.fn>).mock.calls[0]![0].prompt as string;
    expect(prompt).not.toMatch(/counterparty|occurredOn|label/i);
  });

  it("asks for Spanish when requested, keeping the same grounding rules", async () => {
    const p = provider({ summary: "Puedes pagar 597.61 al mes.", steps: [] });
    await coachMessage(p, { ...input, affordableQuota: 597.61 }, "es");
    const system = (p.generateJson as ReturnType<typeof vi.fn>).mock.calls[0]![0].system as string;
    expect(system).toMatch(/Spanish/);
    expect(system).toMatch(/decimal separator/);
  });
});
