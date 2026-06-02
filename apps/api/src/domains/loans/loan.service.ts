import { eq, and, isNull } from "drizzle-orm";
import { db, schema } from "../../shared/db/index.js";
import { AppError } from "../../shared/errors/index.js";
import {
  calculateLoanSchedule,
  totalInterestFromSchedule,
  totalPayableFromSchedule,
  simulateExtraPayment,
} from "../../shared/utils/financial.formulas.js";
import type {
  CreateLoanInput,
  UpdateLoanInput,
  LoanSimulationInput,
  LoanCompareInput,
  RecordLoanPaymentInput,
} from "@finapp/shared";

export class LoanService {
  async createLoan(userId: string, input: CreateLoanInput) {
    const schedule = calculateLoanSchedule({
      principal: input.principal,
      annualInterestRate: input.annualInterestRate,
      termMonths: input.termMonths,
      startDate: input.startDate,
      interestMethod: input.interestMethod,
      paymentCycle: input.paymentCycle,
    });

    const totalInterest = totalInterestFromSchedule(schedule);
    const totalPayable = totalPayableFromSchedule(schedule);

    const [loan] = await db
      .insert(schema.loans)
      .values({
        userId,
        ...input,
        totalInterest,
        totalPayable,
        outstandingBalance: input.principal,
        status: "active",
      })
      .returning();

    if (!loan) throw AppError.internal("Failed to create loan");

    // Persist schedule
    await db.insert(schema.loanScheduleItems).values(
      schedule.map((item) => ({
        loanId: loan.id,
        userId,
        period: item.period,
        dueDate: item.dueDate,
        principalPayment: item.principalPayment,
        interestPayment: item.interestPayment,
        totalPayment: item.totalPayment,
        remainingBalance: item.remainingBalance,
        isPaid: false,
      }))
    );

    return loan;
  }

  async getUserLoans(userId: string) {
    return db.query.loans.findMany({
      where: and(eq(schema.loans.userId, userId), isNull(schema.loans.deletedAt)),
      orderBy: (t, { desc }) => [desc(t.createdAt)],
    });
  }

  async getLoanById(userId: string, loanId: string) {
    const loan = await db.query.loans.findFirst({
      where: and(
        eq(schema.loans.id, loanId),
        eq(schema.loans.userId, userId),
        isNull(schema.loans.deletedAt)
      ),
    });
    if (!loan) throw AppError.notFound("Loan", loanId);
    return loan;
  }

  async getLoanSchedule(userId: string, loanId: string) {
    await this.getLoanById(userId, loanId);
    return db.query.loanScheduleItems.findMany({
      where: eq(schema.loanScheduleItems.loanId, loanId),
      orderBy: (t, { asc }) => [asc(t.period)],
    });
  }

  async recordPayment(userId: string, loanId: string, input: RecordLoanPaymentInput) {
    const loan = await this.getLoanById(userId, loanId);

    const scheduleItem = await db.query.loanScheduleItems.findFirst({
      where: and(
        eq(schema.loanScheduleItems.loanId, loanId),
        eq(schema.loanScheduleItems.period, input.period)
      ),
    });

    if (!scheduleItem) throw AppError.notFound("Schedule item");
    if (scheduleItem.isPaid) throw AppError.conflict(`Period ${input.period} is already paid`);

    await db
      .update(schema.loanScheduleItems)
      .set({
        isPaid: true,
        actualPaymentDate: input.actualPaymentDate,
        actualPaymentAmount: input.actualPaymentAmount,
        updatedAt: new Date(),
      })
      .where(eq(schema.loanScheduleItems.id, scheduleItem.id));

    // Update outstanding balance
    import("decimal.js").then(({ default: Decimal }) => {
      const newBalance = new Decimal(loan.outstandingBalance)
        .sub(new Decimal(scheduleItem.principalPayment))
        .toFixed(4);

      db.update(schema.loans)
        .set({ outstandingBalance: newBalance, updatedAt: new Date() })
        .where(eq(schema.loans.id, loanId));
    });

    return { success: true };
  }

  async simulate(userId: string, input: LoanSimulationInput) {
    const schedule = await this.getLoanSchedule(userId, input.loanId);
    // Map DB items to LoanScheduleItem type
    const typedSchedule = schedule.map((s) => ({
      period: s.period,
      dueDate: s.dueDate,
      principalPayment: s.principalPayment,
      interestPayment: s.interestPayment,
      totalPayment: s.totalPayment,
      remainingBalance: s.remainingBalance,
      isPaid: s.isPaid,
      actualPaymentDate: s.actualPaymentDate ?? null,
      actualPaymentAmount: s.actualPaymentAmount ?? null,
    }));

    return simulateExtraPayment(typedSchedule, {
      extraPaymentPerPeriod: input.extraPaymentPerPeriod,
      oneTimePayment: input.oneTimePayment,
    });
  }

  async compareLoanScenarios(input: LoanCompareInput) {
    return input.scenarios.map((scenario) => {
      const schedule = calculateLoanSchedule({
        principal: scenario.principal,
        annualInterestRate: scenario.annualInterestRate,
        termMonths: scenario.termMonths,
        startDate: new Date().toISOString().slice(0, 10),
        interestMethod: scenario.interestMethod,
      });

      const totalInterest = totalInterestFromSchedule(schedule);
      const totalPayable = totalPayableFromSchedule(schedule);
      const monthlyPayment = schedule[0]?.totalPayment ?? "0";

      return {
        label: scenario.label,
        principal: scenario.principal,
        annualInterestRate: scenario.annualInterestRate,
        termMonths: scenario.termMonths,
        interestMethod: scenario.interestMethod,
        monthlyPayment,
        totalInterest,
        totalPayable,
      };
    });
  }

  async getLoansSummary(userId: string) {
    const { default: Decimal } = await import("decimal.js");
    const loans = await this.getUserLoans(userId);
    const activeLoans = loans.filter((l) => l.status !== "closed");

    const totalOutstanding = activeLoans.reduce(
      (sum, l) => sum.add(new Decimal(l.outstandingBalance)),
      new Decimal(0)
    );

    // This month's payable (sum of schedule items due this month)
    const now = new Date();
    const thisMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;

    const overdueCount = loans.filter((l) => l.status === "overdue").length;

    return {
      totalOutstanding: totalOutstanding.toFixed(4),
      overdueCount,
      activeLoanCount: activeLoans.length,
      thisMonthDue: thisMonth,
    };
  }

  async softDelete(userId: string, loanId: string) {
    await this.getLoanById(userId, loanId);
    await db
      .update(schema.loans)
      .set({ deletedAt: new Date(), updatedAt: new Date() })
      .where(eq(schema.loans.id, loanId));
  }
}

export const loanService = new LoanService();
