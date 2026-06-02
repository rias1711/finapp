import { describe, it, expect } from "vitest";
import {
  calculateLoanSchedule,
  totalInterestFromSchedule,
  simulateExtraPayment,
  futureValue,
  requiredMonthlyContribution,
  grossProfit,
  grossMarginPercent,
  paybackMonths,
  debtToIncomeRatio,
} from "./financial.formulas.js";

// ─── Loan Tests ──────────────────────────────────────────────────────────────

describe("calculateLoanSchedule - flat rate", () => {
  const schedule = calculateLoanSchedule({
    principal: "100000000",     // 100 triệu
    annualInterestRate: "12",   // 12%/năm
    termMonths: 12,
    startDate: "2024-01-01",
    interestMethod: "flat_rate",
  });

  it("returns correct number of periods", () => {
    expect(schedule).toHaveLength(12);
  });

  it("interest per period is constant (flat rate)", () => {
    const interests = schedule.map((s) => s.interestPayment);
    expect(new Set(interests).size).toBe(1);
  });

  it("final remaining balance is 0", () => {
    const last = schedule.at(-1)!;
    expect(parseFloat(last.remainingBalance)).toBeCloseTo(0, 2);
  });

  it("principal per period is equal", () => {
    const principals = schedule.map((s) => s.principalPayment);
    expect(new Set(principals).size).toBe(1);
  });
});

describe("calculateLoanSchedule - reducing balance", () => {
  const schedule = calculateLoanSchedule({
    principal: "100000000",
    annualInterestRate: "12",
    termMonths: 12,
    startDate: "2024-01-01",
    interestMethod: "reducing_balance",
  });

  it("interest decreases each period", () => {
    for (let i = 1; i < schedule.length; i++) {
      expect(parseFloat(schedule[i]!.interestPayment))
        .toBeLessThan(parseFloat(schedule[i - 1]!.interestPayment));
    }
  });

  it("flat rate total interest > reducing balance total interest", () => {
    const flatSchedule = calculateLoanSchedule({
      principal: "100000000",
      annualInterestRate: "12",
      termMonths: 12,
      startDate: "2024-01-01",
      interestMethod: "flat_rate",
    });
    const flatTotal = parseFloat(totalInterestFromSchedule(flatSchedule));
    const reducingTotal = parseFloat(totalInterestFromSchedule(schedule));
    expect(flatTotal).toBeGreaterThan(reducingTotal);
  });

  it("final remaining balance approaches 0", () => {
    const last = schedule.at(-1)!;
    expect(parseFloat(last.remainingBalance)).toBeCloseTo(0, 2);
  });
});

describe("calculateLoanSchedule - edge cases", () => {
  it("handles 0% interest rate", () => {
    const schedule = calculateLoanSchedule({
      principal: "60000000",
      annualInterestRate: "0",
      termMonths: 6,
      startDate: "2024-01-01",
      interestMethod: "reducing_balance",
    });
    expect(schedule).toHaveLength(6);
    schedule.forEach((s) => {
      expect(parseFloat(s.interestPayment)).toBe(0);
    });
  });

  it("handles single period loan", () => {
    const schedule = calculateLoanSchedule({
      principal: "10000000",
      annualInterestRate: "10",
      termMonths: 1,
      startDate: "2024-01-01",
      interestMethod: "reducing_balance",
    });
    expect(schedule).toHaveLength(1);
  });

  it("handles 360-month (30-year) mortgage", () => {
    const schedule = calculateLoanSchedule({
      principal: "2000000000",
      annualInterestRate: "8.5",
      termMonths: 360,
      startDate: "2024-01-01",
      interestMethod: "reducing_balance",
    });
    expect(schedule).toHaveLength(360);
    expect(parseFloat(schedule.at(-1)!.remainingBalance)).toBeCloseTo(0, 0);
  });
});

// ─── Simulation Tests ────────────────────────────────────────────────────────

describe("simulateExtraPayment", () => {
  const baseSchedule = calculateLoanSchedule({
    principal: "100000000",
    annualInterestRate: "12",
    termMonths: 24,
    startDate: "2024-01-01",
    interestMethod: "reducing_balance",
  });

  it("extra payment reduces total interest", () => {
    const result = simulateExtraPayment(baseSchedule, {
      extraPaymentPerPeriod: "2000000",
    });
    expect(parseFloat(result.interestSaved)).toBeGreaterThan(0);
  });

  it("extra payment shortens loan term", () => {
    const result = simulateExtraPayment(baseSchedule, {
      extraPaymentPerPeriod: "5000000",
    });
    expect(result.periodsReduced).toBeGreaterThan(0);
    expect(result.newTermMonths).toBeLessThan(24);
  });

  it("one-time payment at period 1 saves interest", () => {
    const result = simulateExtraPayment(baseSchedule, {
      oneTimePayment: { amount: "20000000", atPeriod: 1 },
    });
    expect(parseFloat(result.interestSaved)).toBeGreaterThan(0);
  });
});

// ─── Goal Formulas ───────────────────────────────────────────────────────────

describe("futureValue", () => {
  it("calculates correctly with 0% return", () => {
    const fv = futureValue({
      presentValue: "10000000",
      annualReturnRate: "0",
      monthlyContribution: "1000000",
      months: 12,
    });
    expect(parseFloat(fv)).toBeCloseTo(22000000, -3);
  });

  it("returns more with higher interest rate", () => {
    const fv8 = parseFloat(futureValue({
      presentValue: "0",
      annualReturnRate: "8",
      monthlyContribution: "1000000",
      months: 60,
    }));
    const fv0 = parseFloat(futureValue({
      presentValue: "0",
      annualReturnRate: "0",
      monthlyContribution: "1000000",
      months: 60,
    }));
    expect(fv8).toBeGreaterThan(fv0);
  });
});

describe("requiredMonthlyContribution", () => {
  it("returns 0 if already at target", () => {
    const result = requiredMonthlyContribution({
      targetAmount: "50000000",
      currentAmount: "60000000",
      annualReturnRate: "0",
      months: 12,
    });
    expect(parseFloat(result)).toBe(0);
  });

  it("calculates shortfall correctly with 0% return", () => {
    const result = requiredMonthlyContribution({
      targetAmount: "120000000",
      currentAmount: "0",
      annualReturnRate: "0",
      months: 12,
    });
    expect(parseFloat(result)).toBeCloseTo(10000000, -3);
  });
});

// ─── Business Formulas ───────────────────────────────────────────────────────

describe("grossProfit / grossMarginPercent", () => {
  it("calculates gross profit correctly", () => {
    expect(parseFloat(grossProfit("100000000", "60000000"))).toBeCloseTo(40000000, 0);
  });

  it("calculates gross margin percent", () => {
    expect(parseFloat(grossMarginPercent("100000000", "60000000"))).toBeCloseTo(40, 1);
  });

  it("handles zero revenue", () => {
    expect(grossMarginPercent("0", "0")).toBe("0.0000");
  });
});

describe("paybackMonths", () => {
  it("returns correct payback period", () => {
    const months = paybackMonths("100000000", [
      "20000000", "20000000", "20000000", "20000000", "20000000"
    ]);
    expect(months).toBe(5);
  });

  it("returns -1 if not recovered", () => {
    const months = paybackMonths("100000000", ["10000000", "10000000"]);
    expect(months).toBe(-1);
  });
});

// ─── Personal Finance ────────────────────────────────────────────────────────

describe("debtToIncomeRatio", () => {
  it("calculates DTI correctly", () => {
    const dti = debtToIncomeRatio("4000000", "20000000");
    expect(parseFloat(dti)).toBeCloseTo(20, 1);
  });

  it("returns 0 when income is 0", () => {
    expect(debtToIncomeRatio("5000000", "0")).toBe("0.0000");
  });
});
