/** Figures a person can dispute, with their display names. */
export const APPEALABLE_FIELDS: Record<string, string> = {
  monthly_income: "Monthly income",
  income_stability: "Income stability",
  payment_compliance: "Bills paid on time",
  monthly_obligations: "Monthly obligations",
  affordable_quota: "Affordable installment",
  other: "Something else (a document or a transaction)",
};

export const DOC_KIND_LABEL: Record<string, string> = {
  wallet_statement: "Wallet statement",
  payslip: "Payslip",
  utility_bill: "Utility bill",
  rent_receipt: "Rent receipt",
  bank_statement: "Bank statement",
};

export const STATUS_LABEL: Record<string, string> = {
  approved: "Approved",
  rejected: "Declined",
  countered: "Counteroffer",
  pending: "Pending",
};
