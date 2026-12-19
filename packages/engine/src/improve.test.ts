import { describe, expect, it } from "vitest";
import { computeReport, suggestImprovements, type BillPayment, type EngineInput, type Transaction } from "./index";

const MONTHS = ["2026-06", "2026-07", "2026-08", "2026-09", "2026-10", "2026-11"];
const salary = (m: string, amount = 2000): Transaction => ({ occurredOn: `${m}-28`, amount, direction: "in", category: "income" });
const rent = (m: string, paidDay = "05"): BillPayment => ({ kind: "rent", dueDate: `${m}-05`, paidDate: `${m}-${paidDay}`, amount: 600 });

const base = (): EngineInput => ({ asOf: "2026-12-19", transactions: MONTHS.map((m) => salary(m)), billPayments: MONTHS.map((m) => rent(m)) });

describe("suggestImprovements", () => {
  it("suggests nothing for a clean, steady, complete file", () => {
    expect(suggestImprovements(base())).toEqual([]);
  });

  it("quantifies paying late bills on time by re-running the engine", () => {
    const input = base();
    input.billPayments[2] = rent("2026-08", "20");
    const [s] = suggestImprovements(input);
    expect(s!.id).toBe("pay_bills_on_time");
    expect(s!.quotaNow).toBe(computeReport(input).affordableQuota);
    expect(s!.quotaIf).toBe(computeReport(base()).affordableQuota);
    expect(s!.quotaIf!).toBeGreaterThan(s!.quotaNow);
  });

  it("asks for bills when there are none", () => {
    const input = { ...base(), billPayments: [] };
    expect(suggestImprovements(input).map((s) => s.id)).toContain("add_bill_history");
  });

  it("asks for more months when income history is too short", () => {
    const input = { ...base(), transactions: [salary("2026-11")] };
    const ids = suggestImprovements(input).map((s) => s.id);
    expect(ids).toContain("add_income_months");
    expect(ids).not.toContain("cover_full_window");
  });

  it("asks to cover the full window when some months are missing", () => {
    const input = { ...base(), transactions: MONTHS.slice(2).map((m) => salary(m)), billPayments: MONTHS.slice(2).map((m) => rent(m)) };
    expect(suggestImprovements(input).map((s) => s.id)).toContain("cover_full_window");
  });

  it("flags unstable income", () => {
    const input = { ...base(), transactions: MONTHS.map((m, i) => salary(m, i % 2 ? 3400 : 600)) };
    expect(suggestImprovements(input).map((s) => s.id)).toContain("steadier_income");
  });

  it("quantifies finishing an existing loan", () => {
    const input = base();
    input.transactions.push(...MONTHS.map((m): Transaction => ({ occurredOn: `${m}-15`, amount: 300, direction: "out", category: "loan_payment" })));
    const s = suggestImprovements(input).find((x) => x.id === "reduce_existing_debt")!;
    expect(s.quotaIf).toBe(computeReport(base()).affordableQuota);
  });

  it("does not mutate the input", () => {
    const input = base();
    input.billPayments[0] = rent("2026-06", "25");
    const snap = JSON.stringify(input);
    suggestImprovements(input);
    expect(JSON.stringify(input)).toBe(snap);
  });
});
