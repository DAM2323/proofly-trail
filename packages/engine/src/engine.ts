import { addMonths, monthKey, monthRange, toDayNumber } from "./dates";
import { EngineInputError } from "./errors";
import { countConfirmed, countLargeDeposits, dropRepeatedBills, dropRepeatedTransactions } from "./evidence";
import type {
  BillKind,
  BillPayment,
  EngineInput,
  EngineParams,
  Evidence,
  Explanation,
  Flag,
  MonthlyBucket,
  Report,
  Transaction,
  TxCategory,
} from "./types";

export const ENGINE_VERSION = "0.2.0";

/**
 * Default parameters. These are product assumptions chosen to be conservative
 * and easy to explain. They are not regulatory limits.
 */
export const DEFAULT_PARAMS: EngineParams = {
  windowMonths: 6,
  minIncomeMonths: 3,
  graceDays: 5,
  maxDebtToIncome: 0.35,
  maxDisposableShare: 0.5,
  riskFloor: 0.6,
  confirmDays: 3,
  largeDepositFactor: 2.5,
  largeDepositMinCount: 4,
};

const CATEGORIES: readonly TxCategory[] = ["income", "rent", "utility", "loan_payment", "other"];
const BILL_KINDS: readonly BillKind[] = ["rent", "electricity", "water", "phone", "internet", "loan"];

/** Neutral compliance used in the risk multiplier when there is no bill history at all. */
const NEUTRAL_COMPLIANCE = 0.5;

type Group = "rent" | "utilities" | "loanPayments";

const BILL_GROUP: Record<BillKind, Group> = {
  rent: "rent",
  electricity: "utilities",
  water: "utilities",
  phone: "utilities",
  internet: "utilities",
  loan: "loanPayments",
};

const TX_GROUP: Partial<Record<TxCategory, Group>> = {
  rent: "rent",
  utility: "utilities",
  loan_payment: "loanPayments",
};

function toCents(amount: number, field: string): number {
  if (typeof amount !== "number" || !Number.isFinite(amount)) {
    throw new EngineInputError(`${field} must be a finite number`);
  }
  if (amount < 0) throw new EngineInputError(`${field} must not be negative`);
  return Math.round(amount * 100);
}

const fromCents = (c: number): number => Math.round(c) / 100;
const round3 = (x: number): number => Math.round(x * 1000) / 1000;
const clamp01 = (x: number): number => Math.min(1, Math.max(0, x));

function median(values: number[]): number {
  const s = [...values].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 ? s[mid]! : (s[mid - 1]! + s[mid]!) / 2;
}

function validateParams(p: EngineParams): void {
  const intIn = (k: keyof EngineParams, lo: number, hi: number) => {
    const v = p[k];
    if (!Number.isInteger(v) || v < lo || v > hi) throw new EngineInputError(`params.${k} must be an integer in [${lo}, ${hi}]`);
  };
  const ratio = (k: keyof EngineParams) => {
    const v = p[k];
    if (!Number.isFinite(v) || v <= 0 || v > 1) throw new EngineInputError(`params.${k} must be in (0, 1]`);
  };
  intIn("windowMonths", 1, 24);
  intIn("minIncomeMonths", 1, 24);
  intIn("graceDays", 0, 31);
  intIn("confirmDays", 0, 31);
  intIn("largeDepositMinCount", 1, 1000);
  if (!Number.isFinite(p.largeDepositFactor) || p.largeDepositFactor < 1) throw new EngineInputError("params.largeDepositFactor must be 1 or more");
  ratio("maxDebtToIncome");
  ratio("maxDisposableShare");
  ratio("riskFloor");
  if (p.minIncomeMonths > p.windowMonths) throw new EngineInputError("params.minIncomeMonths cannot exceed params.windowMonths");
}

function validateTransaction(t: Transaction, i: number): number {
  const f = `transactions[${i}]`;
  toDayNumber(t.occurredOn, `${f}.occurredOn`);
  if (t.direction !== "in" && t.direction !== "out") throw new EngineInputError(`${f}.direction must be "in" or "out"`);
  if (!CATEGORIES.includes(t.category)) throw new EngineInputError(`${f}.category is not a known category`);
  if (t.category === "income" && t.direction !== "in") throw new EngineInputError(`${f} is income but its direction is "out"`);
  if (TX_GROUP[t.category] && t.direction !== "out") throw new EngineInputError(`${f} is ${t.category} but its direction is "in"`);
  return toCents(t.amount, `${f}.amount`);
}

function validateBill(b: BillPayment, i: number): { due: number; paid: number | null; cents: number } {
  const f = `billPayments[${i}]`;
  if (!BILL_KINDS.includes(b.kind)) throw new EngineInputError(`${f}.kind is not a known bill kind`);
  const due = toDayNumber(b.dueDate, `${f}.dueDate`);
  const paid = b.paidDate === null ? null : toDayNumber(b.paidDate, `${f}.paidDate`);
  return { due, paid, cents: toCents(b.amount, `${f}.amount`) };
}

/**
 * Computes an affordability report. Pure and deterministic: the same input
 * always yields the same report, and nothing outside the arguments is read.
 */
export function computeReport(input: EngineInput): Report {
  const params: EngineParams = { ...DEFAULT_PARAMS, ...(input.params ?? {}) };
  validateParams(params);
  const asOfDay = toDayNumber(input.asOf, "asOf");
  if (!Array.isArray(input.transactions)) throw new EngineInputError("transactions must be an array");
  if (!Array.isArray(input.billPayments)) throw new EngineInputError("billPayments must be an array");
  const declaredMonthlyDebt = input.declaredMonthlyDebt ?? null;
  const declaredCents = declaredMonthlyDebt === null ? 0 : toCents(declaredMonthlyDebt, "declaredMonthlyDebt");
  input.transactions.forEach(validateTransaction);
  input.billPayments.forEach(validateBill);

  // Nothing counts twice, whoever uploads it and however many times.
  const { kept: transactions, repeated: repeatedTransactions } = dropRepeatedTransactions(input.transactions);
  const { kept: bills, repeated: repeatedBills } = dropRepeatedBills(input.billPayments);

  // Window: the N full calendar months before the month of asOf.
  const windowTo = addMonths(monthKey(input.asOf), -1);
  const windowFrom = addMonths(windowTo, -(params.windowMonths - 1));
  const inWindow = (k: string) => k >= windowFrom && k <= windowTo;

  type Acc = { income: number; tx: Record<Group, number>; bills: Record<Group, number> };
  const acc = new Map<string, Acc>();
  const bucket = (k: string): Acc => {
    let a = acc.get(k);
    if (!a) {
      a = { income: 0, tx: { rent: 0, utilities: 0, loanPayments: 0 }, bills: { rent: 0, utilities: 0, loanPayments: 0 } };
      acc.set(k, a);
    }
    return a;
  };

  transactions.forEach((t, i) => {
    const cents = validateTransaction(t, i);
    const k = monthKey(t.occurredOn);
    if (!inWindow(k)) return;
    const b = bucket(k);
    if (t.category === "income") b.income += cents;
    const g = TX_GROUP[t.category];
    if (g) b.tx[g] += cents;
  });

  let judged = 0;
  let onTime = 0;
  let late = 0;
  let unpaid = 0;
  bills.forEach((bp, i) => {
    const { due, paid, cents } = validateBill(bp, i);
    const k = monthKey(bp.dueDate);
    if (!inWindow(k)) return;
    const deadline = due + params.graceDays;
    if (paid !== null) {
      bucket(monthKey(bp.paidDate!)).bills[BILL_GROUP[bp.kind]] += cents;
      judged++;
      if (paid <= deadline) onTime++;
      else late++;
    } else if (deadline < asOfDay) {
      judged++;
      unpaid++;
    }
    // Unpaid but still inside the grace period: not judged yet.
  });

  // Months analysed: from the first month in the window that has any data, to the end of the window.
  const dataMonths = [...acc.keys()].filter(inWindow).sort();
  const months = dataMonths.length ? monthRange(dataMonths[0]!, windowTo) : [];

  const monthly: MonthlyBucket[] = months.map((k) => {
    const a = acc.get(k);
    // When the same payment appears both as a transaction and as a bill, take the larger
    // of the two per group so that it is not counted twice.
    const pick = (g: Group) => (a ? Math.max(a.tx[g], a.bills[g]) : 0);
    return {
      month: k,
      income: fromCents(a?.income ?? 0),
      rent: fromCents(pick("rent")),
      utilities: fromCents(pick("utilities")),
      loanPayments: fromCents(pick("loanPayments")),
    };
  });

  const flags: Flag[] = [];
  const explanations: Explanation[] = [];
  const n = monthly.length;
  const incomes = monthly.map((m) => m.income);
  const incomeMonths = incomes.filter((x) => x > 0).length;
  const avg = (xs: number[]) => (xs.length ? xs.reduce((s, x) => s + x, 0) / xs.length : 0);

  // Monthly income: median of monthly totals, robust to one unusually good or bad month.
  const monthlyIncome = n ? fromCents(Math.round(median(incomes) * 100)) : 0;
  explanations.push({
    field: "monthly_income",
    summary: n
      ? `Median of the income received in each of the last ${n} month(s) analysed (${months[0]} to ${windowTo}). Months with no recorded income count as zero.`
      : "No transactions or bills fall inside the analysis window, so no income can be estimated.",
    inputs: { months_analysed: n, months_with_income: incomeMonths, window_from: windowFrom, window_to: windowTo },
  });

  // Income stability: 1 minus the coefficient of variation, clamped to [0, 1].
  let incomeStability = 0;
  const mean = avg(incomes);
  let cv: number | null = null;
  if (incomeMonths >= params.minIncomeMonths && mean > 0) {
    const sd = Math.sqrt(avg(incomes.map((x) => (x - mean) ** 2)));
    cv = sd / mean;
    incomeStability = round3(clamp01(1 - cv));
  } else {
    flags.push("insufficient_income_history");
  }
  explanations.push({
    field: "income_stability",
    summary:
      cv === null
        ? `At least ${params.minIncomeMonths} months with income are needed to judge stability; ${incomeMonths} found.`
        : `1 minus the coefficient of variation of monthly income (${round3(cv)}). 1 means the same income every month; 0 means income varies as much as its average.`,
    inputs: { mean_monthly_income: fromCents(Math.round(mean * 100)), coefficient_of_variation: cv === null ? null : round3(cv), min_income_months: params.minIncomeMonths },
  });

  // Payment compliance: on-time bills over bills that could be judged.
  let paymentCompliance: number | null = null;
  if (judged > 0) {
    paymentCompliance = round3(onTime / judged);
  } else {
    flags.push("no_bill_history");
  }
  if (unpaid > 0) flags.push("unpaid_bills");
  explanations.push({
    field: "payment_compliance",
    summary:
      paymentCompliance === null
        ? "No bills with a due date inside the window, so on-time payment cannot be measured yet. Upload rent receipts or utility bills to add this."
        : `${onTime} of ${judged} bills were paid on or before the due date plus ${params.graceDays} grace day(s). ${late} late, ${unpaid} unpaid.`,
    inputs: { on_time: onTime, late, unpaid, judged, grace_days: params.graceDays },
  });

  // Obligations and the affordable installment.
  const rent = avg(monthly.map((m) => m.rent));
  const utilities = avg(monthly.map((m) => m.utilities));
  // The person's own answer counts when it is higher than what the documents show.
  const existingDebt = Math.max(avg(monthly.map((m) => m.loanPayments)), declaredCents / 100);
  const monthlyObligations = fromCents(Math.round((rent + utilities + existingDebt) * 100));
  const existingDebtPayments = fromCents(Math.round(existingDebt * 100));

  const dtiRoom = monthlyIncome * params.maxDebtToIncome - existingDebt;
  const disposable = monthlyIncome - rent - utilities - existingDebt;
  if (n > 0 && disposable < 0) flags.push("negative_disposable_income");
  const disposableRoom = disposable * params.maxDisposableShare;
  const base = Math.max(0, Math.min(dtiRoom, disposableRoom));
  const complianceForRisk = paymentCompliance ?? NEUTRAL_COMPLIANCE;
  const riskMultiplier = params.riskFloor + (1 - params.riskFloor) * incomeStability * complianceForRisk;
  const affordableQuota = flags.includes("insufficient_income_history")
    ? 0
    : fromCents(Math.floor(base * riskMultiplier * 100));

  const leftForLiving = fromCents(Math.round((disposable - affordableQuota) * 100));

  const windowBills = bills.filter((b) => inWindow(monthKey(b.dueDate)) && b.paidDate !== null);
  const evidence: Evidence = {
    paidBills: windowBills.length,
    confirmedBills: countConfirmed(windowBills, transactions, params.confirmDays),
    repeatedBills,
    repeatedTransactions,
    monthsAnalysed: n,
    rentMonths: monthly.filter((m) => m.rent > 0).length,
    utilityMonths: monthly.filter((m) => m.utilities > 0).length,
    declaredMonthlyDebt,
    largeDeposits: countLargeDeposits(transactions.filter((t) => inWindow(monthKey(t.occurredOn))), params),
  };
  // A missing cost makes the installment look higher than it is, so say it instead of rewarding it.
  if (n > 0 && evidence.rentMonths < n) flags.push("rent_gaps");
  if (n > 0 && evidence.utilityMonths < n) flags.push("utility_gaps");
  if (declaredMonthlyDebt === null) flags.push("debt_not_declared");
  if (evidence.largeDeposits > 0) flags.push("large_deposits");

  explanations.push({
    field: "monthly_obligations",
    summary: "Average monthly rent, utilities and existing loan payments in the months analysed.",
    inputs: { rent: fromCents(Math.round(rent * 100)), utilities: fromCents(Math.round(utilities * 100)), existing_debt: existingDebtPayments },
  });
  explanations.push({
    field: "affordable_quota",
    summary: flags.includes("insufficient_income_history")
      ? "Not estimated: there is not enough income history yet."
      : `The lower of two limits, then adjusted for risk. Debt limit: ${params.maxDebtToIncome * 100}% of income minus existing debt payments. Budget limit: ${params.maxDisposableShare * 100}% of what is left after rent, utilities and debt. The result is multiplied by ${round3(riskMultiplier)}, which rises with income stability and on-time payments.`,
    inputs: {
      debt_limit: fromCents(Math.round(dtiRoom * 100)),
      budget_limit: fromCents(Math.round(disposableRoom * 100)),
      risk_multiplier: round3(riskMultiplier),
      compliance_used: complianceForRisk,
    },
  });

  return {
    engineVersion: ENGINE_VERSION,
    asOf: input.asOf,
    window: { from: windowFrom, to: windowTo, months: params.windowMonths },
    params,
    monthly,
    monthlyIncome,
    incomeStability,
    paymentCompliance,
    monthlyObligations,
    existingDebtPayments,
    affordableQuota,
    leftForLiving,
    evidence,
    flags,
    explanations,
  };
}
