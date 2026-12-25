import type { BillPayment, EngineInput, Transaction } from "@proofly/engine";

/**
 * SYNTHETIC DATA. Every person, amount and document below is invented for the
 * demo. Nothing here comes from a real statement. Stored with is_synthetic = true.
 */

export interface DemoDocument {
  id: string;
  kind: "wallet_statement" | "payslip" | "utility_bill" | "rent_receipt" | "bank_statement";
  title: string;
  period: string;
  isSynthetic: true;
}

export interface DemoPersona {
  id: string;
  displayName: string;
  story: string;
  country: string;
  currency: string;
  /** Fixed so the demo report stays identical whenever a judge opens it. */
  asOf: string;
  documents: DemoDocument[];
  input: EngineInput;
  isSynthetic: true;
}

const MONTHS = ["2026-06", "2026-07", "2026-08", "2026-09", "2026-10", "2026-11"] as const;

// Client transfers received through a digital wallet, per month (PEN).
const INCOME: Record<(typeof MONTHS)[number], number[]> = {
  "2026-06": [620, 540, 480, 510],
  "2026-07": [700, 460, 380, 440],
  "2026-08": [760, 520, 560, 460],
  "2026-09": [590, 610, 400, 450],
  "2026-10": [680, 560, 470, 500],
  "2026-11": [650, 530, 520, 420],
};
const INCOME_DAYS = ["03", "11", "19", "27"];

// Day each bill was paid, per month. Rent due on the 5th, phone the 10th, water the 18th, electricity the 20th.
const PAID: Record<(typeof MONTHS)[number], { rent: string; phone: string; water: string; electricity: string }> = {
  "2026-06": { rent: "04", phone: "09", water: "17", electricity: "19" },
  "2026-07": { rent: "05", phone: "10", water: "18", electricity: "20" },
  "2026-08": { rent: "09", phone: "08", water: "16", electricity: "21" },
  "2026-09": { rent: "13", phone: "10", water: "18", electricity: "20" }, // rent paid late
  "2026-10": { rent: "05", phone: "10", water: "26", electricity: "18" }, // water paid late
  "2026-11": { rent: "03", phone: "09", water: "17", electricity: "20" },
};
const ELECTRICITY = [88.4, 92.1, 95.7, 90.3, 86.9, 89.5];
const WATER = [34.2, 35.8, 33.9, 36.1, 35.0, 34.6];

const billPayments: BillPayment[] = MONTHS.flatMap((m, i): BillPayment[] => [
  { kind: "rent", dueDate: `${m}-05`, paidDate: `${m}-${PAID[m].rent}`, amount: 700 },
  { kind: "phone", dueDate: `${m}-10`, paidDate: `${m}-${PAID[m].phone}`, amount: 49.9 },
  { kind: "water", dueDate: `${m}-18`, paidDate: `${m}-${PAID[m].water}`, amount: WATER[i]! },
  { kind: "electricity", dueDate: `${m}-20`, paidDate: `${m}-${PAID[m].electricity}`, amount: ELECTRICITY[i]! },
]);

// Rent of the first three months was paid in cash, so those payments cannot be confirmed in the wallet.
const CASH_RENT = new Set(["2026-06", "2026-07", "2026-08"]);

const transactions: Transaction[] = [
  ...MONTHS.flatMap((m) =>
    INCOME[m].map((amount, i): Transaction => ({ occurredOn: `${m}-${INCOME_DAYS[i]}`, amount, direction: "in", category: "income" })),
  ),
  ...billPayments
    .filter((b) => !(b.kind === "rent" && CASH_RENT.has(b.dueDate.slice(0, 7))))
    .map((b): Transaction => ({ occurredOn: b.paidDate!, amount: b.amount, direction: "out", category: b.kind === "rent" ? "rent" : "utility" })),
]
  .sort((a, b) => a.occurredOn.localeCompare(b.occurredOn))
  .map((t) => ({ ...t, source: "doc-wallet", fromStatement: true }));

export const LUCIA: DemoPersona = {
  id: "demo-lucia",
  displayName: "Lucía (synthetic persona)",
  story:
    "Lucía is a freelance graphic designer in Lima. Her clients pay her through a digital wallet, she rents a room and pays her own utilities. She has never had a loan or a credit card, so to a lender she has no history at all.",
  country: "PE",
  currency: "PEN",
  asOf: "2026-12-15",
  documents: [
    { id: "doc-wallet", kind: "wallet_statement", title: "Digital wallet statement", period: "Jun to Nov 2026", isSynthetic: true },
    { id: "doc-rent", kind: "rent_receipt", title: "Rent receipts", period: "Jun to Nov 2026", isSynthetic: true },
    { id: "doc-electricity", kind: "utility_bill", title: "Electricity bills", period: "Jun to Nov 2026", isSynthetic: true },
    { id: "doc-water", kind: "utility_bill", title: "Water bills", period: "Jun to Nov 2026", isSynthetic: true },
    { id: "doc-phone", kind: "utility_bill", title: "Phone bills", period: "Jun to Nov 2026", isSynthetic: true },
  ],
  input: { asOf: "2026-12-15", transactions, billPayments, declaredMonthlyDebt: 0 },
  isSynthetic: true,
};

export const PERSONAS: DemoPersona[] = [LUCIA];

export interface DemoDocumentWithData extends DemoDocument {
  transactions: Transaction[];
  billPayments: BillPayment[];
}

const DOC_BILL_KIND: Record<string, BillPayment["kind"] | undefined> = {
  "doc-rent": "rent",
  "doc-electricity": "electricity",
  "doc-water": "water",
  "doc-phone": "phone",
};

/** The persona's documents with the rows each one contributes. */
export function documentsWithData(persona: DemoPersona): DemoDocumentWithData[] {
  return persona.documents.map((d) => ({
    ...d,
    transactions: d.kind === "wallet_statement" ? persona.input.transactions : [],
    billPayments: persona.input.billPayments.filter((b) => b.kind === DOC_BILL_KIND[d.id]),
  }));
}
