import { eq, and, isNull, sql } from "drizzle-orm";
import { db, schema } from "../../shared/db/index.js";
import { personalService } from "../personal/personal.service.js";
import { loanService } from "../loans/loan.service.js";
import { goalService } from "../goals/goal.service.js";
import { investService } from "../invest/invest.service.js";
import { businessService } from "../business/business.service.js";
import { ALERT_THRESHOLDS } from "@finapp/shared";
import type { DashboardAlert } from "@finapp/shared";

export class DashboardService {
  async getSummary(userId: string, year: number, month: number) {
    // Fetch all domain data in parallel
    const [personalStats, loansSummary, goals, portfolioValuation, businessPnL] =
      await Promise.all([
        personalService.getMonthlyStats(userId, year, month),
        loanService.getLoansSummary(userId),
        goalService.getUserGoals(userId),
        investService.getPortfolioValuation(userId),
        businessService.getPnLReport(userId, { month, year }).catch(() => null),
      ]);

    const { default: Decimal } = await import("decimal.js");

    // ── Goals summary ──────────────────────────────────────────────────────

    const activeGoals = goals.filter((g) => g.status !== "achieved");
    const behindGoals = goals.filter((g) => g.status === "behind");
    const totalTargetAmount = goals
      .reduce((s, g) => s.add(new Decimal(g.targetAmount)), new Decimal(0))
      .toFixed(4);
    const totalCurrentAmount = goals
      .reduce((s, g) => s.add(new Decimal(g.currentAmount)), new Decimal(0))
      .toFixed(4);

    // ── This month's loan obligations ─────────────────────────────────────

    const now = new Date();
    const monthStr = `${year}-${String(month).padStart(2, "0")}`;
    const loanObligation = await db
      .select({
        total: sql<string>`coalesce(sum(total_payment), 0)::text`,
      })
      .from(schema.loanScheduleItems)
      .where(
        and(
          eq(schema.loanScheduleItems.userId, userId),
          sql`to_char(due_date::date, 'YYYY-MM') = ${monthStr}`,
          eq(schema.loanScheduleItems.isPaid, false)
        )
      );

    const thisMonthPayable = loanObligation[0]?.total ?? "0";

    // ── Alerts ────────────────────────────────────────────────────────────

    const alerts: DashboardAlert[] = [];

    // DTI check
    const monthlyIncome = personalStats.totalIncome;
    if (new Decimal(monthlyIncome).gt(0)) {
      const dti = new Decimal(thisMonthPayable)
        .div(new Decimal(monthlyIncome))
        .toNumber();

      if (dti >= ALERT_THRESHOLDS.CRITICAL_DEBT_TO_INCOME) {
        alerts.push({
          type: "high_debt_ratio",
          severity: "danger",
          message: `Tỷ lệ trả nợ/thu nhập đang ở mức ${(dti * 100).toFixed(0)}% — rất cao`,
          referenceId: null,
        });
      } else if (dti >= ALERT_THRESHOLDS.HIGH_DEBT_TO_INCOME) {
        alerts.push({
          type: "high_debt_ratio",
          severity: "warning",
          message: `Tỷ lệ trả nợ/thu nhập đang ở mức ${(dti * 100).toFixed(0)}%`,
          referenceId: null,
        });
      }
    }

    // Overdue loans
    if (loansSummary.overdueCount > 0) {
      alerts.push({
        type: "loan_overdue",
        severity: "danger",
        message: `Có ${loansSummary.overdueCount} khoản vay quá hạn cần xử lý ngay`,
        referenceId: null,
      });
    }

    // Behind goals
    behindGoals.forEach((g) => {
      alerts.push({
        type: "goal_behind",
        severity: "warning",
        message: `Mục tiêu "${g.name}" đang chậm tiến độ`,
        referenceId: g.id,
      });
    });

    // Negative personal cash flow
    if (new Decimal(personalStats.netCashFlow).lt(0)) {
      alerts.push({
        type: "negative_cash_flow",
        severity: "warning",
        message: `Dòng tiền cá nhân tháng này âm ${new Decimal(personalStats.netCashFlow).abs().toFixed(0)} VND`,
        referenceId: null,
      });
    }

    // Negative business cash flow
    if (businessPnL && new Decimal(businessPnL.netCashFlow).lt(0)) {
      alerts.push({
        type: "negative_cash_flow",
        severity: "warning",
        message: `Dòng tiền kinh doanh tháng này âm`,
        referenceId: null,
      });
    }

    return {
      period: { month, year },
      personal: {
        totalIncome: personalStats.totalIncome,
        totalExpense: personalStats.totalExpense,
        netCashFlow: personalStats.netCashFlow,
        savingsRate: personalStats.savingsRate,
      },
      loans: {
        totalOutstanding: loansSummary.totalOutstanding,
        thisMonthPayable,
        debtToIncomeRatio:
          new Decimal(monthlyIncome).gt(0)
            ? new Decimal(thisMonthPayable)
                .div(new Decimal(monthlyIncome))
                .mul(100)
                .toFixed(4)
            : "0.0000",
        overdueCount: loansSummary.overdueCount,
      },
      goals: {
        activeCount: activeGoals.length,
        behindCount: behindGoals.length,
        totalTargetAmount,
        totalCurrentAmount,
      },
      investment: {
        totalMarketValue: portfolioValuation.summary.totalMarketValue,
        totalUnrealizedPnL: portfolioValuation.summary.totalUnrealizedPnL,
        totalUnrealizedPnLPercent: portfolioValuation.summary.totalUnrealizedPnLPercent,
      },
      business: businessPnL
        ? {
            monthlyRevenue: businessPnL.totalRevenue,
            monthlyGrossProfit: businessPnL.grossProfit,
            monthlyNetProfit: businessPnL.netProfit,
            netCashFlow: businessPnL.netCashFlow,
          }
        : null,
      alerts,
    };
  }
}

export const dashboardService = new DashboardService();
