import { describe, expect, it } from "vitest";
import { EngineInputError, maxPrincipal, monthlyInstallment, simulateLoan } from "./index";

describe("loan maths", () => {
  it("splits a zero-rate loan evenly", () => {
    expect(monthlyInstallment({ principal: 1000, annualRatePct: 0, termMonths: 10 })).toBe(100);
  });

  it("matches the standard amortisation formula", () => {
    // 10,000 at 12% nominal over 12 months: 888.4879, rounded up to the cent.
    expect(monthlyInstallment({ principal: 10_000, annualRatePct: 12, termMonths: 12 })).toBe(888.49);
  });

  it("finds a principal whose installment fits the quota", () => {
    const p = maxPrincipal(500, 24, 12);
    expect(monthlyInstallment({ principal: p, annualRatePct: 24, termMonths: 12 })).toBeLessThanOrEqual(500);
    expect(monthlyInstallment({ principal: p + 10, annualRatePct: 24, termMonths: 12 })).toBeGreaterThan(500);
  });

  it("reports whether a simulated loan fits the quota", () => {
    const s = simulateLoan({ principal: 10_000, annualRatePct: 12, termMonths: 12 }, 660);
    expect(s.fitsQuota).toBe(false);
    expect(s.totalInterest).toBeCloseTo(661.88, 2);
    expect(simulateLoan({ principal: 3000, annualRatePct: 12, termMonths: 12 }, 660).fitsQuota).toBe(true);
    expect(simulateLoan({ principal: 3000, annualRatePct: 12, termMonths: 12 }).fitsQuota).toBeNull();
  });

  it.each([
    [{ principal: 0, annualRatePct: 10, termMonths: 12 }],
    [{ principal: 1000, annualRatePct: -1, termMonths: 12 }],
    [{ principal: 1000, annualRatePct: 10, termMonths: 0 }],
    [{ principal: 1000, annualRatePct: 10, termMonths: 6.5 }],
    [{ principal: Number.NaN, annualRatePct: 10, termMonths: 12 }],
  ])("rejects invalid terms %o", (terms) => {
    expect(() => monthlyInstallment(terms)).toThrow(EngineInputError);
  });

  it("rejects a negative quota", () => {
    expect(() => maxPrincipal(-1, 10, 12)).toThrow(EngineInputError);
  });
});
