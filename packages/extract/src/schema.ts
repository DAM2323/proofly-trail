import { z } from "zod";

export const DOC_KINDS = ["wallet_statement", "payslip", "utility_bill", "rent_receipt", "bank_statement"] as const;
export type DocKind = (typeof DOC_KINDS)[number];

const isoDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "must be YYYY-MM-DD")
  .refine((s) => {
    const d = new Date(`${s}T00:00:00Z`);
    return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
  }, "must be a real calendar date");

const amount = z.number().finite().nonnegative().max(10_000_000);

/** What the model must return. Anything else is rejected, never stored. */
export const ModelOutputSchema = z.object({
  documentKind: z.enum(DOC_KINDS),
  currency: z.string().regex(/^[A-Z]{3}$/, "must be an ISO 4217 code"),
  transactions: z
    .array(
      z.object({
        date: isoDate,
        amount,
        direction: z.enum(["in", "out"]),
        category: z.enum(["income", "rent", "utility", "loan_payment", "other"]),
        counterparty: z.string().max(200).nullable(),
        label: z.string().max(300),
      }),
    )
    .max(1000),
  bills: z
    .array(
      z.object({
        kind: z.enum(["rent", "electricity", "water", "phone", "internet", "loan"]),
        dueDate: isoDate,
        paidDate: isoDate.nullable(),
        amount,
        reference: z.string().max(100).nullish(),
      }),
    )
    .max(200),
  confidence: z.number().min(0).max(1),
  notes: z.array(z.string().max(300)).max(20),
});

export type ModelOutput = z.infer<typeof ModelOutputSchema>;

/** Stored shape: identical to ModelOutput but with counterparties replaced by keyed hashes. */
export interface SanitizedTransaction {
  date: string;
  amount: number;
  direction: "in" | "out";
  category: "income" | "rent" | "utility" | "loan_payment" | "other";
  counterpartyHash: string | null;
  label: string;
}

/** A bill with its printed number replaced by a keyed hash. */
export interface SanitizedBill {
  kind: ModelOutput["bills"][number]["kind"];
  dueDate: string;
  paidDate: string | null;
  amount: number;
  referenceHash: string | null;
}

export interface ExtractionResult {
  provider: string;
  model: string;
  documentKind: DocKind;
  currency: string;
  transactions: SanitizedTransaction[];
  bills: SanitizedBill[];
  confidence: number;
  notes: string[];
  warnings: string[];
}

/** Plain-text description of the schema, sent in the prompt. */
export const SCHEMA_DESCRIPTION = `Return one JSON object with exactly these keys:
{
  "documentKind": one of ${DOC_KINDS.map((k) => `"${k}"`).join(", ")},
  "currency": ISO 4217 code such as "PEN", "CAD" or "USD",
  "transactions": [ { "date": "YYYY-MM-DD", "amount": positive number, "direction": "in" | "out",
                      "category": "income" | "rent" | "utility" | "loan_payment" | "other",
                      "counterparty": person or company name exactly as printed, or null,
                      "label": short generic description WITHOUT any person name } ],
  "bills": [ { "kind": "rent" | "electricity" | "water" | "phone" | "internet" | "loan",
               "dueDate": "YYYY-MM-DD", "paidDate": "YYYY-MM-DD" or null, "amount": positive number,
               "reference": the number printed for THIS one bill or receipt (invoice or receipt number), or null.
                            Never the customer, account, supply, contract or phone number, which repeats every month } ],
  "confidence": number from 0 to 1, your confidence that every value was read correctly,
  "notes": array of short strings about anything unreadable or ambiguous
}`;
