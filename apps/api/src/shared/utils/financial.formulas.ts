/**
 * Core financial formulas — all inputs/outputs are Decimal.js instances or strings.
 * Never use native JS numbers for money calculations.
 */

import Decimal from "decimal.js";
import dayjs from "dayjs";
import type { LoanScheduleItem, LoanSimulationResult } from "@finapp/shared";

// Configure Decimal for financial precision
Decimal.set({ precision: 20, rounding: Decimal.ROUND_HALF_UP });

// ─── Loan Formulas ───────────────────────────────────────────────────────────

export interface LoanParams {
  principal: string;
  annualInterestRate: string; // e.g. "12.5" means 12.5%
  termMonths: number;
  startDate: string;         // YYYY-MM-DD
  interestMethod: "flat_rate" | "reducing_balance";
  paymentCycle?: "monthly" | "quarterly" | "biweekly";
}

/**
 * Calculate full amortization schedule for a loan.
 * Returns array of LoanScheduleItem (all money as string).
 */
export function calculateLoanSchedule(params: LoanParams): LoanScheduleItem[] {
  const {
    principal,
    annualInterestRate,
    termMonths,
    startDate,
    interestMethod,
    paymentCycle = "monthly",
  } = params;

  const P = new Decimal(principal);
  const annualRate = new Decimal(annualInterestRate).div(100);

  // Determine periods per year by cycle
  const periodsPerYear = paymentCycle === "monthly" ? 12
    : paymentCycle === "quarterly" ? 4
    : 26; // biweekly

  const ratePerPeriod = annualRate.div(periodsPerYear);
  const totalPeriods = paymentCycle === "monthly" ? termMonths
    : paymentCycle === "quarterly" ? Math.ceil(termMonths / 3)
    : Math.ceil(termMonths * 2);

  const schedule: LoanScheduleItem[] = [];

  if (interestMethod === "flat_rate") {
    return _flatRateSchedule(P, ratePerPeriod, totalPeriods, startDate, paymentCycle);
  } else {
    return _reducingBalanceSchedule(P, ratePerPeriod, totalPeriods, startDate, paymentCycle);
  }
}

function _flatRateSchedule(
  principal: Decimal,
  ratePerPeriod: Decimal,
  totalPeriods: number,
  startDate: string,
  cycle: string
): LoanScheduleItem[] {
  const schedule: LoanScheduleItem[] = [];
  const principalPerPeriod = principal.div(totalPeriods);
  const interestPerPeriod = principal.mul(ratePerPeriod);
  const totalPaymentPerPeriod = principalPerPeriod.add(interestPerPeriod);

  let remaining = principal;
  let currentDate = dayjs(startDate);

  for (let i = 1; i <= totalPeriods; i++) {
    const dueDate = _nextDueDate(currentDate, cycle);
    remaining = remaining.sub(principalPerPeriod);

    schedule.push({
      period: i,
      dueDate: dueDate.format("YYYY-MM-DD"),
      principalPayment: principalPerPeriod.toFixed(4),
      interestPayment: interestPerPeriod.toFixed(4),
      totalPayment: totalPaymentPerPeriod.toFixed(4),
      remainingBalance: remaining.lt(0) ? "0.0000" : remaining.toFixed(4),
      isPaid: false,
      actualPaymentDate: null,
      actualPaymentAmount: null,
    });

    currentDate = dueDate;
  }

  return schedule;
}

function _reducingBalanceSchedule(
  principal: Decimal,
  ratePerPeriod: Decimal,
  totalPeriods: number,
  startDate: string,
  cycle: string
): LoanScheduleItem[] {
  const schedule: LoanScheduleItem[] = [];
  const principalPerPeriod = principal.div(totalPeriods);

  let remaining = principal;
  let currentDate = dayjs(startDate);

  for (let i = 1; i <= totalPeriods; i++) {
    const dueDate = _nextDueDate(currentDate, cycle);
    const interestThisPeriod = remaining.mul(ratePerPeriod);
    const totalPayment = principalPerPeriod.add(interestThisPeriod);
    remaining = remaining.sub(principalPerPeriod);

    schedule.push({
      period: i,
      dueDate: dueDate.format("YYYY-MM-DD"),
      principalPayment: principalPerPeriod.toFixed(4),
      interestPayment: interestThisPeriod.toFixed(4),
      totalPayment: totalPayment.toFixed(4),
      remainingBalance: remaining.lt(0) ? "0.0000" : remaining.toFixed(4),
      isPaid: false,
      actualPaymentDate: null,
      actualPaymentAmount: null,
    });

    currentDate = dueDate;
  }

  return schedule;
}

/**
 * Compute total interest from a schedule.
 */
export function totalInterestFromSchedule(schedule: LoanScheduleItem[]): string {
  return schedule
    .reduce((sum, item) => sum.add(new Decimal(item.interestPayment)), new Decimal(0))
    .toFixed(4);
}

/**
 * Compute total payable from a schedule.
 */
export function totalPayableFromSchedule(schedule: LoanScheduleItem[]): string {
  return schedule
    .reduce((sum, item) => sum.add(new Decimal(item.totalPayment)), new Decimal(0))
    .toFixed(4);
}

/**
 * Simulate extra payment impact on loan.
 */
export function simulateExtraPayment(
  schedule: LoanScheduleItem[],
  options: {
    extraPaymentPerPeriod?: string;
    oneTimePayment?: { amount: string; atPeriod: number };
  }
): LoanSimulationResult {
  const originalTotalInterest = new Decimal(totalInterestFromSchedule(schedule));

  // Clone and recalculate with extra payments
  const newSchedule: LoanScheduleItem[] = [];
  let remaining = new Decimal(schedule[0]!.remainingBalance).add(
    new Decimal(schedule[0]!.principalPayment)
  ); // reconstruct original principal

  // Re-derive principal per period and rate per period from original schedule
  const p0 = schedule[0]!;
  const principalPerPeriod = new Decimal(p0.principalPayment);
  const ratePerPeriod = new Decimal(p0.remainingBalance).gt(0)
    ? new Decimal(p0.interestPayment).div(
        new Decimal(p0.remainingBalance).add(principalPerPeriod)
      )
    : new Decimal(0);

  for (let i = 0; i < schedule.length; i++) {
    const original = schedule[i]!;
    if (remaining.lte(0)) break;

    const interest = remaining.mul(ratePerPeriod);
    let principal = principalPerPeriod;

    // Apply extra payments
    if (options.extraPaymentPerPeriod) {
      principal = principal.add(new Decimal(options.extraPaymentPerPeriod));
    }
    if (options.oneTimePayment && options.oneTimePayment.atPeriod === original.period) {
      principal = principal.add(new Decimal(options.oneTimePayment.amount));
    }

    // Cap principal to remaining balance
    if (principal.gt(remaining)) {
      principal = remaining;
    }

    remaining = remaining.sub(principal);

    newSchedule.push({
      ...original,
      principalPayment: principal.toFixed(4),
      interestPayment: interest.toFixed(4),
      totalPayment: principal.add(interest).toFixed(4),
      remainingBalance: remaining.lt(0) ? "0.0000" : remaining.toFixed(4),
    });
  }

  const newTotalInterest = new Decimal(totalInterestFromSchedule(newSchedule));
  const interestSaved = originalTotalInterest.sub(newTotalInterest);

  return {
    originalTotalInterest: originalTotalInterest.toFixed(4),
    newTotalInterest: newTotalInterest.toFixed(4),
    interestSaved: interestSaved.toFixed(4),
    periodsReduced: schedule.length - newSchedule.length,
    newTermMonths: newSchedule.length,
    newSchedule,
  };
}

// ─── Goal / Compound Interest Formulas ───────────────────────────────────────

/**
 * Future value with compound interest and periodic contributions (PMT).
 * FV = PV*(1+r)^n + PMT * ((1+r)^n - 1) / r
 */
export function futureValue(params: {
  presentValue: string;
  annualReturnRate: string; // percent e.g. "8"
  monthlyContribution: string;
  months: number;
}): string {
  const PV = new Decimal(params.presentValue);
  const PMT = new Decimal(params.monthlyContribution);
  const r = new Decimal(params.annualReturnRate).div(100).div(12);
  const n = params.months;

  if (r.eq(0)) {
    return PV.add(PMT.mul(n)).toFixed(4);
  }

  const growth = r.add(1).pow(n);
  const fvPV = PV.mul(growth);
  const fvPMT = PMT.mul(growth.sub(1).div(r));

  return fvPV.add(fvPMT).toFixed(4);
}

/**
 * Required monthly contribution to reach a target amount.
 */
export function requiredMonthlyContribution(params: {
  targetAmount: string;
  currentAmount: string;
  annualReturnRate: string;
  months: number;
}): string {
  const target = new Decimal(params.targetAmount);
  const PV = new Decimal(params.currentAmount);
  const r = new Decimal(params.annualReturnRate).div(100).div(12);
  const n = params.months;

  if (n <= 0) return "0.0000";

  if (r.eq(0)) {
    const shortfall = target.sub(PV);
    return shortfall.lte(0) ? "0.0000" : shortfall.div(n).toFixed(4);
  }

  const growth = r.add(1).pow(n);
  const shortfall = target.sub(PV.mul(growth));
  if (shortfall.lte(0)) return "0.0000";

  const denominator = growth.sub(1).div(r);
  return shortfall.div(denominator).toFixed(4);
}

// ─── Business Formulas ───────────────────────────────────────────────────────

export function grossProfit(revenue: string, cogs: string): string {
  return new Decimal(revenue).sub(new Decimal(cogs)).toFixed(4);
}

export function grossMarginPercent(revenue: string, cogs: string): string {
  const rev = new Decimal(revenue);
  if (rev.eq(0)) return "0.0000";
  return grossProfit(revenue, cogs)
    .valueOf()
    ? new Decimal(grossProfit(revenue, cogs)).div(rev).mul(100).toFixed(4)
    : "0.0000";
}

export function netProfit(
  revenue: string,
  cogs: string,
  operatingExpenses: string,
  financialExpenses: string,
  otherIncome = "0"
): string {
  return new Decimal(revenue)
    .sub(new Decimal(cogs))
    .sub(new Decimal(operatingExpenses))
    .sub(new Decimal(financialExpenses))
    .add(new Decimal(otherIncome))
    .toFixed(4);
}

/**
 * Payback period in months.
 * Uses cumulative cash flow when cashflows are uneven.
 */
export function paybackMonths(
  initialInvestment: string,
  monthlyCashFlows: string[]
): number {
  const investment = new Decimal(initialInvestment);
  let cumulative = new Decimal(0);

  for (let i = 0; i < monthlyCashFlows.length; i++) {
    cumulative = cumulative.add(new Decimal(monthlyCashFlows[i]!));
    if (cumulative.gte(investment)) {
      return i + 1;
    }
  }

  return -1; // Not recovered within given periods
}

// ─── Personal Finance Formulas ───────────────────────────────────────────────

export function savingsRate(savings: string, income: string): string {
  const inc = new Decimal(income);
  if (inc.eq(0)) return "0.0000";
  return new Decimal(savings).div(inc).mul(100).toFixed(4);
}

export function debtToIncomeRatio(monthlyDebtPayment: string, monthlyIncome: string): string {
  const income = new Decimal(monthlyIncome);
  if (income.eq(0)) return "0.0000";
  return new Decimal(monthlyDebtPayment).div(income).mul(100).toFixed(4);
}

// ─── Investment Formulas ─────────────────────────────────────────────────────

export function unrealizedPnL(quantity: string, avgCost: string, currentPrice: string): string {
  const mktValue = new Decimal(quantity).mul(new Decimal(currentPrice));
  const costBasis = new Decimal(quantity).mul(new Decimal(avgCost));
  return mktValue.sub(costBasis).toFixed(4);
}

export function unrealizedPnLPercent(quantity: string, avgCost: string, currentPrice: string): string {
  const costBasis = new Decimal(quantity).mul(new Decimal(avgCost));
  if (costBasis.eq(0)) return "0.0000";
  return new Decimal(unrealizedPnL(quantity, avgCost, currentPrice))
    .div(costBasis)
    .mul(100)
    .toFixed(4);
}

// ─── Internal Helpers ────────────────────────────────────────────────────────

function _nextDueDate(current: dayjs.Dayjs, cycle: string): dayjs.Dayjs {
  switch (cycle) {
    case "monthly": return current.add(1, "month");
    case "quarterly": return current.add(3, "month");
    case "biweekly": return current.add(14, "day");
    default: return current.add(1, "month");
  }
}
