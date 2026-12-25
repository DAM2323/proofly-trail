import { describe, expect, it } from "vitest";
import { LUCIA, documentsWithData } from "../../../demo-data/src/index";
import { computeReport, EngineInputError, type BillPayment, type EngineInput, type Transaction } from "./index";

const lucia = (): EngineInput => structuredClone(LUCIA.input);
const quota = (i: EngineInput) => computeReport(i).affordableQuota;

describe("nothing counts twice", () => {
  it("keeps the installment when a wallet statement is uploaded twice", () => {
    const input = lucia();
    input.transactions.push(...input.transactions.map((t) => ({ ...t, source: "second-upload" })));
    expect(quota(input)).toBe(quota(lucia()));
    expect(computeReport(input).evidence!.repeatedTransactions).toBe(LUCIA.input.transactions.length);
  });

  it("keeps two equal deposits on one day when a single statement lists both", () => {
    const t: Transaction = { occurredOn: "2026-11-10", amount: 100, direction: "in", category: "income", source: "a" };
    expect(computeReport({ asOf: "2026-12-15", transactions: [t, { ...t }], billPayments: [] }).evidence!.repeatedTransactions).toBe(0);
  });

  it("keeps the on-time rate when the same bill is uploaded three times", () => {
    const input = lucia();
    const good = input.billPayments.find((b) => b.kind === "electricity")!;
    input.billPayments.push({ ...good }, { ...good });
    const r = computeReport(input);
    expect(r.paymentCompliance).toBe(computeReport(lucia()).paymentCompliance);
    expect(r.evidence!.repeatedBills).toBe(2);
  });

  it("does not let an edited copy replace a late payment", () => {
    const input = lucia();
    const late = input.billPayments.find((b) => b.kind === "water" && b.dueDate === "2026-10-18")!;
    input.billPayments.push({ ...late, paidDate: "2026-10-17" });
    expect(computeReport(input).paymentCompliance).toBe(computeReport(lucia()).paymentCompliance);
  });

  it("lets a paid copy update an unpaid bill", () => {
    const b: BillPayment = { kind: "water", dueDate: "2026-11-18", paidDate: null, amount: 30 };
    const r = computeReport({ asOf: "2026-12-15", transactions: [], billPayments: [b, { ...b, paidDate: "2026-11-17" }] });
    expect(r.paymentCompliance).toBe(1);
  });

  it("accepts rent paid twice a month", () => {
    const rent = (d: string): BillPayment => ({ kind: "rent", dueDate: d, paidDate: d, amount: 300 });
    expect(computeReport({ asOf: "2026-12-15", transactions: [], billPayments: [rent("2026-11-01"), rent("2026-11-15")] }).evidence!.repeatedBills).toBe(0);
  });
});

describe("confirmed payments", () => {
  it("confirms the bills that appear in the wallet and leaves cash rent unconfirmed", () => {
    expect(computeReport(lucia()).evidence).toMatchObject({ paidBills: 24, confirmedBills: 21 });
  });

  it("does not let a bill confirm itself", () => {
    const input = lucia();
    input.transactions = input.transactions.map((t) => ({ ...t, fromStatement: false }));
    expect(computeReport(input).evidence!.confirmedBills).toBe(0);
  });

  it("uses each movement once", () => {
    const pay: Transaction = { occurredOn: "2026-11-10", amount: 50, direction: "out", category: "utility", fromStatement: true };
    const bill = (kind: BillPayment["kind"]): BillPayment => ({ kind, dueDate: "2026-11-10", paidDate: "2026-11-10", amount: 50 });
    expect(computeReport({ asOf: "2026-12-15", transactions: [pay], billPayments: [bill("water"), bill("phone")] }).evidence!.confirmedBills).toBe(1);
  });
});

describe("what is missing is said, not rewarded", () => {
  it("has no gaps with every document", () => {
    expect(computeReport(lucia()).flags).toEqual([]);
  });

  it("flags rent when it is hidden", () => {
    const input = lucia();
    input.billPayments = input.billPayments.filter((b) => b.kind !== "rent");
    input.transactions = input.transactions.filter((t) => t.category !== "rent");
    expect(computeReport(input).flags).toContain("rent_gaps");
  });

  it("does not raise the installment when utility bills paid from the wallet are left out", () => {
    const docs = documentsWithData(LUCIA).filter((d) => !["doc-electricity", "doc-phone"].includes(d.id));
    const input = { ...lucia(), billPayments: docs.flatMap((d) => d.billPayments) };
    expect(quota(input)).toBeLessThan(quota(lucia()));
  });

  it("counts a declared loan and asks when there is no answer", () => {
    const input = lucia();
    input.declaredMonthlyDebt = 300;
    expect(computeReport(input).existingDebtPayments).toBe(300);
    expect(quota(input)).toBeLessThan(quota(lucia()));
    input.declaredMonthlyDebt = null;
    expect(computeReport(input).flags).toContain("debt_not_declared");
    input.declaredMonthlyDebt = -1;
    expect(() => computeReport(input)).toThrow(EngineInputError);
  });

  it("points out deposits that may be loans", () => {
    const input = lucia();
    for (const m of ["07", "08", "09", "10"]) input.transactions.push({ occurredOn: `2026-${m}-12`, amount: 1500, direction: "in", category: "income" });
    const r = computeReport(input);
    expect(r.flags).toContain("large_deposits");
    expect(r.evidence!.largeDeposits).toBe(4);
  });
});

it("says what is left to live on", () => {
  const r = computeReport(lucia());
  expect(r.affordableQuota).toBe(597.61);
  expect(r.leftForLiving).toBeCloseTo(2135 - 875.32 - 597.61, 1);
});
