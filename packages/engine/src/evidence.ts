import { toDayNumber } from "./dates";
import type { BillPayment, EngineParams, Transaction, TxCategory } from "./types";

const cents = (x: number) => Math.round(x * 100);

/**
 * The same movement can appear in two documents (a statement uploaded twice, or
 * a payslip and the bank deposit it produced). Rows that share date, amount and
 * direction are counted as many times as the single document that lists them
 * most, never the sum. Rows without a source are left alone.
 */
export function dropRepeatedTransactions(txs: Transaction[]): { kept: Transaction[]; repeated: number } {
  const best = new Map<string, { source: string; n: number }>();
  const counts = new Map<string, number>();
  const keyOf = (t: Transaction) => `${t.occurredOn}|${cents(t.amount)}|${t.direction}`;
  for (const t of txs) {
    if (!t.source) continue;
    const key = keyOf(t);
    const n = (counts.get(`${key}|${t.source}`) ?? 0) + 1;
    counts.set(`${key}|${t.source}`, n);
    const b = best.get(key);
    if (!b || n > b.n) best.set(key, { source: t.source, n });
  }
  const kept = txs.filter((t) => !t.source || best.get(keyOf(t))!.source === t.source);
  return { kept, repeated: txs.length - kept.length };
}

/**
 * One bill per service and due month. Rent and loans can really fall due more
 * than once a month, so for them only the same due date is a repeat. Of two
 * versions of a bill the cautious one is kept: paid beats unpaid (it is an
 * update), then the later payment date, then the larger amount.
 */
export function billKey(b: Pick<BillPayment, "kind" | "dueDate">): string {
  return `${b.kind}|${b.kind === "rent" || b.kind === "loan" ? b.dueDate : b.dueDate.slice(0, 7)}`;
}

export function dropRepeatedBills(bills: BillPayment[]): { kept: BillPayment[]; repeated: number } {
  const byKey = new Map<string, BillPayment>();
  for (const b of bills) {
    const key = billKey(b);
    const prev = byKey.get(key);
    if (!prev) {
      byKey.set(key, b);
      continue;
    }
    const a = prev.paidDate ?? "";
    const c = b.paidDate ?? "";
    if (c > a || (c === a && b.amount > prev.amount)) byKey.set(key, b);
  }
  return { kept: [...byKey.values()], repeated: bills.length - byKey.size };
}

const MATCHING: Record<BillPayment["kind"], TxCategory> = {
  rent: "rent",
  electricity: "utility",
  water: "utility",
  phone: "utility",
  internet: "utility",
  loan: "loan_payment",
};

/** Paid bills that also appear as money leaving a wallet or bank statement. Each movement confirms one bill at most. */
export function countConfirmed(bills: BillPayment[], txs: Transaction[], days: number): number {
  const pool = txs.filter((t) => t.fromStatement && t.direction === "out").map((t) => ({ t, day: toDayNumber(t.occurredOn, "occurredOn"), used: false }));
  let n = 0;
  for (const b of bills) {
    if (b.paidDate === null) continue;
    const paid = toDayNumber(b.paidDate, "paidDate");
    const hit = pool
      .filter(
        (p) =>
          !p.used &&
          cents(p.t.amount) === cents(b.amount) &&
          Math.abs(p.day - paid) <= days &&
          (p.t.category === MATCHING[b.kind] || p.t.category === "other"),
      )
      .sort((x, y) => Math.abs(x.day - paid) - Math.abs(y.day - paid))[0];
    if (hit) {
      hit.used = true;
      n++;
    }
  }
  return n;
}

/** Deposits far above the person's usual one. They still count as income, but a loan or a sale can look the same. */
export function countLargeDeposits(txs: Transaction[], params: EngineParams): number {
  const amounts = txs.filter((t) => t.category === "income").map((t) => t.amount).sort((a, b) => a - b);
  if (amounts.length < params.largeDepositMinCount) return 0;
  // Lower median: a few big deposits must not hide themselves by moving the middle.
  const typical = amounts[Math.floor((amounts.length - 1) / 2)]!;
  return amounts.filter((a) => a > typical * params.largeDepositFactor).length;
}
