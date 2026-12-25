import { computeReport } from "./engine";
import type { EngineInput, Report } from "./types";

export type SuggestionId =
  | "pay_bills_on_time"
  | "add_bill_history"
  | "add_income_months"
  | "cover_full_window"
  | "steadier_income"
  | "reduce_existing_debt";

export interface Suggestion {
  id: SuggestionId;
  title: string;
  detail: string;
  /** Affordable installment today and in the what-if scenario, when it can be computed. */
  quotaNow: number;
  quotaIf: number | null;
}

/**
 * Deterministic improvement suggestions. Each numeric what-if is produced by
 * re-running the same engine on a modified copy of the input, so the numbers
 * are exactly what the rules would give. Sorted by gain, largest first.
 */
export function suggestImprovements(input: EngineInput, report: Report = computeReport(input)): Suggestion[] {
  const out: Suggestion[] = [];
  const now = report.affordableQuota;
  const compliance = report.explanations.find((e) => e.field === "payment_compliance")?.inputs ?? {};
  const late = Number(compliance.late ?? 0);
  const unpaid = Number(compliance.unpaid ?? 0);

  if (late + unpaid > 0) {
    const fixed: EngineInput = {
      ...input,
      billPayments: input.billPayments.map((b) => ({ ...b, paidDate: b.dueDate })),
    };
    const ifQuota = computeReport(fixed).affordableQuota;
    out.push({
      id: "pay_bills_on_time",
      title: "Pay every bill by its due date",
      detail: `${late} late and ${unpaid} unpaid bill(s) in the window lower your on-time rate. With all of them on time, the same rules would give a higher installment.`,
      quotaNow: now,
      quotaIf: ifQuota,
    });
  }

  if (report.flags.includes("no_bill_history")) {
    out.push({
      id: "add_bill_history",
      title: "Add rent receipts or utility bills",
      detail: "Without bills, on-time payment cannot be measured and is treated as neutral. Bills you paid on time are the strongest evidence you can add.",
      quotaNow: now,
      quotaIf: null,
    });
  }

  if (report.flags.includes("insufficient_income_history")) {
    out.push({
      id: "add_income_months",
      title: `Add at least ${report.params.minIncomeMonths} months of income`,
      detail: "Upload more wallet statements or payslips so income stability can be measured. Until then no installment is estimated.",
      quotaNow: now,
      quotaIf: null,
    });
  } else if (report.monthly.length > 0 && report.monthly.length < report.params.windowMonths) {
    out.push({
      id: "cover_full_window",
      title: `Cover the full ${report.params.windowMonths} months`,
      detail: `Only ${report.monthly.length} month(s) are covered. Older statements give a fuller picture of your income.`,
      quotaNow: now,
      quotaIf: null,
    });
  }

  if (!report.flags.includes("insufficient_income_history") && report.incomeStability < 0.8) {
    out.push({
      id: "steadier_income",
      title: "Show steadier income",
      detail: `Your income stability is ${Math.round(report.incomeStability * 100)}%. Regular, recurring clients or a fixed payment day raise it over time.`,
      quotaNow: now,
      quotaIf: null,
    });
  }

  if (report.existingDebtPayments > 0) {
    const noDebt: EngineInput = {
      ...input,
      declaredMonthlyDebt: 0,
      transactions: input.transactions.filter((t) => t.category !== "loan_payment"),
      billPayments: input.billPayments.filter((b) => b.kind !== "loan"),
    };
    out.push({
      id: "reduce_existing_debt",
      title: "Finish paying an existing loan",
      detail: "Existing loan payments count against both limits. Once a loan is paid off, that room becomes available.",
      quotaNow: now,
      quotaIf: computeReport(noDebt).affordableQuota,
    });
  }

  const gain = (s: Suggestion) => (s.quotaIf === null ? -1 : s.quotaIf - s.quotaNow);
  return out.sort((a, b) => gain(b) - gain(a));
}
