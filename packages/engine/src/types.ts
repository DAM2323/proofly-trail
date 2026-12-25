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
  /** Which document the row came from. Lets the engine ignore the same movement listed in two documents. */
  source?: string;
  /** True when that document is a wallet or bank statement, which can confirm that a bill was paid. */
  fromStatement?: boolean;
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
  /** Days between a bill's payment date and the matching statement movement. */
  confirmDays: number;
  /** A deposit above this many times the usual one is pointed out. */
  largeDepositFactor: number;
  /** Deposits needed before a usual one can be told. */
  largeDepositMinCount: number;
}

export interface EngineInput {
  /** The date the report is computed for. Only full months before it are used. */
  asOf: IsoDate;
  transactions: Transaction[];
  billPayments: BillPayment[];
  /** Monthly loan payments the person declared. 0 means "none"; null or missing means they have not answered. */
  declaredMonthlyDebt?: number | null;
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
  | "negative_disposable_income"
  | "rent_gaps"
  | "utility_gaps"
  | "debt_not_declared"
  | "large_deposits";

/** How well the documents support the figures. Never changes a figure by itself. */
export interface Evidence {
  /** Paid bills in the window, and how many also appear in a wallet or bank statement. */
  paidBills: number;
  confirmedBills: number;
  repeatedBills: number;
  repeatedTransactions: number;
  /** Months analysed in which each cost shows up. */
  monthsAnalysed: number;
  rentMonths: number;
  utilityMonths: number;
  declaredMonthlyDebt: number | null;
  largeDeposits: number;
}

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
  /** What is left each month after rent, utilities, debt and an installment of the full quota. */
  leftForLiving: number;
  /** Missing in reports computed before engine 0.2.0. */
  evidence?: Evidence;
  flags: Flag[];
  explanations: Explanation[];
}
