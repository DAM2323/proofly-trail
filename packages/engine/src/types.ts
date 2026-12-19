/** ISO calendar date, YYYY-MM-DD. */
export type IsoDate = string;

export type TxDirection = "in" | "out";
export type TxCategory = "income" | "rent" | "utility" | "loan_payment" | "other";

export interface Transaction {
  occurredOn: IsoDate;
  /** Always non-negative. Direction carries the sign. */
  amount: number;
  direction: TxDirection;
  category: TxCategory;
}

export type BillKind = "rent" | "electricity" | "water" | "phone" | "internet" | "loan";

export interface BillPayment {
  kind: BillKind;
  dueDate: IsoDate;
  /** null when the bill has not been paid (yet). */
  paidDate: IsoDate | null;
  amount: number;
}

/**
 * Every tunable number lives here so that a report can state exactly
 * which parameters produced it. All defaults are assumptions, documented
 * in DEFAULT_PARAMS, not regulatory values.
 */
export interface EngineParams {
  /** How many full calendar months before `asOf` are analysed. */
  windowMonths: number;
  /** Minimum months with any income before income figures are trusted. */
  minIncomeMonths: number;
  /** Days after the due date that still count as on time. */
  graceDays: number;
  /** Maximum share of monthly income that all debt installments may take. */
  maxDebtToIncome: number;
  /** Maximum share of disposable income (after rent, utilities and debt) for a new installment. */
  maxDisposableShare: number;
  /** Floor of the stability/compliance multiplier applied to the installment. */
  riskFloor: number;
}

export interface EngineInput {
  /** The date the report is computed for. Only full months before it are used. */
  asOf: IsoDate;
  transactions: Transaction[];
  billPayments: BillPayment[];
  params?: Partial<EngineParams>;
}

export interface Explanation {
  /** Machine-readable key of the figure being explained. */
  field: string;
  /** Plain-language sentence for the person and the lender. */
  summary: string;
  /** The intermediate values used, so the figure can be recomputed by hand. */
  inputs: Record<string, number | string | null>;
}

export type Flag =
  | "insufficient_income_history"
  | "no_bill_history"
  | "unpaid_bills"
  | "negative_disposable_income";

export interface MonthlyBucket {
  month: string; // YYYY-MM
  income: number;
  rent: number;
  utilities: number;
  loanPayments: number;
}

export interface Report {
  engineVersion: string;
  asOf: IsoDate;
  window: { from: string; to: string; months: number };
  params: EngineParams;
  monthly: MonthlyBucket[];
  monthlyIncome: number;
  /** 0 to 1. 1 means identical income every month. */
  incomeStability: number;
  /** 0 to 1. Share of bills due in the window that were paid on time. null when there are no bills to judge. */
  paymentCompliance: number | null;
  monthlyObligations: number;
  existingDebtPayments: number;
  affordableQuota: number;
  flags: Flag[];
  explanations: Explanation[];
}
