import { describe, expect, it } from "vitest";
import { computeReport, EngineInputError, type BillPayment, type EngineInput, type Transaction } from "./index";

const MONTHS = ["2026-06", "2026-07", "2026-08", "2026-09", "2026-10", "2026-11"];
const ASOF = "2026-12-19";

const salary = (month: string, amount: number): Transaction => ({ occurredOn: `${month}-28`, amount, direction: "in", category: "income" });
const bill = (kind: BillPayment["kind"], month: string, amount: number, paidDay: string | null = "05"): BillPayment => ({
  kind,
  dueDate: `${month}-05`,
  paidDate: paidDay === null ? null : `${month}-${paidDay}`,
  amount,
});

function steadyProfile(): EngineInput {
  return {
    asOf: ASOF,
    declaredMonthlyDebt: 0,
    transactions: MONTHS.map((m) => salary(m, 2000)),
    billPayments: MONTHS.flatMap((m) => [bill("rent", m, 600), bill("electricity", m, 80)]),
  };
}

describe("computeReport: happy path", () => {
  it("computes the hand-checked figures for a steady profile", () => {
    const r = computeReport(steadyProfile());
    expect(r.window).toEqual({ from: "2026-06", to: "2026-11", months: 6 });
    expect(r.monthly).toHaveLength(6);
    expect(r.monthlyIncome).toBe(2000);
    expect(r.incomeStability).toBe(1);
    expect(r.paymentCompliance).toBe(1);
    expect(r.monthlyObligations).toBe(680);
    // debt limit 2000*0.35 = 700; budget limit (2000-680)*0.5 = 660; multiplier 1.
    expect(r.affordableQuota).toBe(660);
    expect(r.flags).toEqual([]);
  });

  it("explains every headline figure", () => {
    const fields = computeReport(steadyProfile()).explanations.map((e) => e.field);
    expect(fields).toEqual(expect.arrayContaining(["monthly_income", "income_stability", "payment_compliance", "monthly_obligations", "affordable_quota"]));
  });

  it("is deterministic and does not mutate its input", () => {
    const input = steadyProfile();
    const snapshot = JSON.stringify(input);
    expect(computeReport(input)).toEqual(computeReport(input));
    expect(JSON.stringify(input)).toBe(snapshot);
  });

  it("ignores data outside the window", () => {
    const input = steadyProfile();
    input.transactions.push(salary("2026-12", 50_000), salary("2025-01", 50_000));
    expect(computeReport(input).monthlyIncome).toBe(2000);
  });

  it("uses the median so one exceptional month does not inflate income", () => {
    const input = steadyProfile();
    input.transactions.push({ occurredOn: "2026-09-15", amount: 10_000, direction: "in", category: "income" });
    expect(computeReport(input).monthlyIncome).toBe(2000);
  });

  it("does not double count a payment that appears as a transaction and as a bill", () => {
    const input = steadyProfile();
    input.transactions.push(...MONTHS.map((m): Transaction => ({ occurredOn: `${m}-05`, amount: 600, direction: "out", category: "rent" })));
    expect(computeReport(input).monthlyObligations).toBe(680);
  });
});

describe("computeReport: income stability", () => {
  it("lowers stability and the quota when income varies", () => {
    const input = steadyProfile();
    input.transactions = MONTHS.map((m, i) => salary(m, i % 2 ? 3000 : 1000));
    const r = computeReport(input);
    // mean 2000, population sd 1000, cv 0.5 -> stability 0.5
    expect(r.incomeStability).toBe(0.5);
    // median of [1000,3000,...] = 2000; base 660; multiplier 0.6 + 0.4*0.5*1 = 0.8
    expect(r.affordableQuota).toBe(528);
  });

  it("refuses to estimate a quota with fewer than the minimum income months", () => {
    const r = computeReport({ asOf: ASOF, transactions: [salary("2026-10", 2000), salary("2026-11", 2000)], billPayments: [] });
    expect(r.flags).toContain("insufficient_income_history");
    expect(r.incomeStability).toBe(0);
    expect(r.affordableQuota).toBe(0);
  });

  it("returns zeros and flags for an empty file", () => {
    const r = computeReport({ asOf: ASOF, transactions: [], billPayments: [] });
    expect(r.monthly).toEqual([]);
    expect(r.monthlyIncome).toBe(0);
    expect(r.affordableQuota).toBe(0);
    expect(r.flags).toEqual(expect.arrayContaining(["insufficient_income_history", "no_bill_history"]));
  });
});

describe("computeReport: payment compliance", () => {
  it("counts a payment inside the grace period as on time and one after it as late", () => {
    const input = steadyProfile();
    input.billPayments = [bill("rent", "2026-10", 600, "10"), bill("rent", "2026-11", 600, "11")];
    const r = computeReport(input);
    expect(r.paymentCompliance).toBe(0.5);
    expect(r.explanations.find((e) => e.field === "payment_compliance")!.inputs).toMatchObject({ on_time: 1, late: 1, unpaid: 0 });
  });

  it("counts unpaid bills past their deadline as missed and flags them", () => {
    const input = steadyProfile();
    input.billPayments.push(bill("water", "2026-11", 30, null));
    const r = computeReport(input);
    expect(r.paymentCompliance).toBe(Math.round((12 / 13) * 1000) / 1000);
    expect(r.flags).toContain("unpaid_bills");
  });

  it("does not judge an unpaid bill that is still inside its grace period", () => {
    const input = { ...steadyProfile(), asOf: "2026-12-02" };
    input.billPayments = [...input.billPayments, { kind: "water" as const, dueDate: "2026-11-30", paidDate: null, amount: 30 }];
    const r = computeReport(input);
    expect(r.paymentCompliance).toBe(1);
    expect(r.flags).not.toContain("unpaid_bills");
  });

  it("reports compliance as unknown, not zero, when there are no bills", () => {
    const input = steadyProfile();
    input.billPayments = [];
    const r = computeReport(input);
    expect(r.paymentCompliance).toBeNull();
    expect(r.flags).toContain("no_bill_history");
    // debt limit 700, budget limit 1000 -> 700; multiplier 0.6 + 0.4*1*0.5 = 0.8
    expect(r.affordableQuota).toBe(560);
  });
});

describe("computeReport: obligations", () => {
  it("subtracts existing loan payments from the debt limit", () => {
    const input = steadyProfile();
    input.transactions.push(...MONTHS.map((m): Transaction => ({ occurredOn: `${m}-15`, amount: 300, direction: "out", category: "loan_payment" })));
    const r = computeReport(input);
    expect(r.existingDebtPayments).toBe(300);
    // debt limit 700-300 = 400; budget limit (2000-980)*0.5 = 510 -> 400
    expect(r.affordableQuota).toBe(400);
  });

  it("returns a zero quota and a flag when obligations exceed income", () => {
    const input = steadyProfile();
    input.billPayments = MONTHS.map((m) => bill("rent", m, 2500));
    const r = computeReport(input);
    expect(r.affordableQuota).toBe(0);
    expect(r.flags).toContain("negative_disposable_income");
  });
});

describe("computeReport: inputs that must fail", () => {
  const withTx = (t: Partial<Transaction>): EngineInput => ({ ...steadyProfile(), transactions: [{ ...salary("2026-11", 100), ...t } as Transaction] });

  it.each([
    ["a negative amount", withTx({ amount: -5 })],
    ["a NaN amount", withTx({ amount: Number.NaN })],
    ["an infinite amount", withTx({ amount: Number.POSITIVE_INFINITY })],
    ["an impossible date", withTx({ occurredOn: "2026-02-30" })],
    ["a non ISO date", withTx({ occurredOn: "19/12/2026" })],
    ["an unknown category", withTx({ category: "gambling" as never })],
    ["income flowing out", withTx({ direction: "out" })],
    ["rent flowing in", withTx({ category: "rent", direction: "in" })],
    ["an invalid asOf", { ...steadyProfile(), asOf: "2026-13-01" }],
    ["a bill with an unknown kind", { ...steadyProfile(), billPayments: [{ kind: "gym" as never, dueDate: "2026-11-05", paidDate: null, amount: 1 }] }],
    ["a bill with an invalid paid date", { ...steadyProfile(), billPayments: [{ kind: "rent" as const, dueDate: "2026-11-05", paidDate: "yesterday", amount: 1 }] }],
    ["a window of zero months", { ...steadyProfile(), params: { windowMonths: 0 } }],
    ["a debt ratio above 100%", { ...steadyProfile(), params: { maxDebtToIncome: 1.5 } }],
    ["more required income months than the window", { ...steadyProfile(), params: { windowMonths: 3, minIncomeMonths: 4 } }],
  ])("rejects %s", (_name, input) => {
    expect(() => computeReport(input as EngineInput)).toThrow(EngineInputError);
  });

  it("rejects missing arrays", () => {
    expect(() => computeReport({ asOf: ASOF, transactions: undefined as never, billPayments: [] })).toThrow(EngineInputError);
  });
});
