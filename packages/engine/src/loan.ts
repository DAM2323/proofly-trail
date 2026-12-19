import { EngineInputError } from "./errors";

export interface LoanTerms {
  principal: number;
  /** Nominal annual rate in percent, e.g. 24 for 24%. Compounded monthly. */
  annualRatePct: number;
  termMonths: number;
}

export interface LoanSimulation extends LoanTerms {
  monthlyInstallment: number;
  totalPaid: number;
  totalInterest: number;
  /** Installment divided by the affordable quota, when a quota is given. */
  quotaUsage: number | null;
  fitsQuota: boolean | null;
}

function checkTerms(rate: number, term: number): void {
  if (!Number.isFinite(rate) || rate < 0 || rate > 200) throw new EngineInputError("annualRatePct must be between 0 and 200");
  if (!Number.isInteger(term) || term < 1 || term > 120) throw new EngineInputError("termMonths must be an integer between 1 and 120");
}

/** Fixed installment of an amortising loan (French system). */
export function monthlyInstallment({ principal, annualRatePct, termMonths }: LoanTerms): number {
  if (!Number.isFinite(principal) || principal <= 0) throw new EngineInputError("principal must be greater than 0");
  checkTerms(annualRatePct, termMonths);
  const r = annualRatePct / 100 / 12;
  const raw = r === 0 ? principal / termMonths : (principal * r) / (1 - (1 + r) ** -termMonths);
  return Math.ceil(raw * 100) / 100;
}

/** Largest principal whose installment does not exceed `quota`. */
export function maxPrincipal(quota: number, annualRatePct: number, termMonths: number): number {
  if (!Number.isFinite(quota) || quota < 0) throw new EngineInputError("quota must be 0 or more");
  checkTerms(annualRatePct, termMonths);
  if (quota === 0) return 0;
  const r = annualRatePct / 100 / 12;
  const raw = r === 0 ? quota * termMonths : (quota * (1 - (1 + r) ** -termMonths)) / r;
  return Math.floor(raw * 100) / 100;
}

export function simulateLoan(terms: LoanTerms, affordableQuota?: number): LoanSimulation {
  const installment = monthlyInstallment(terms);
  const totalPaid = Math.round(installment * terms.termMonths * 100) / 100;
  const hasQuota = typeof affordableQuota === "number";
  return {
    ...terms,
    monthlyInstallment: installment,
    totalPaid,
    totalInterest: Math.round((totalPaid - terms.principal) * 100) / 100,
    quotaUsage: hasQuota && affordableQuota! > 0 ? Math.round((installment / affordableQuota!) * 1000) / 1000 : null,
    fitsQuota: hasQuota ? installment <= affordableQuota! : null,
  };
}
