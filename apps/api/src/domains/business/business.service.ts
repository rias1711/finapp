import { eq, and, isNull, sql, gte, lte } from "drizzle-orm";
import { db, schema } from "../../shared/db/index.js";
import { AppError } from "../../shared/errors/index.js";
import {
  grossProfit,
  grossMarginPercent,
  netProfit,
  paybackMonths,
} from "../../shared/utils/financial.formulas.js";
import type {
  CreateProductInput,
  CreateSaleInput,
  CreateBusinessExpenseInput,
  BusinessReportQuery,
} from "@finapp/shared";
import dayjs from "dayjs";

export class BusinessService {
  // ── Products ──────────────────────────────────────────────────────────────

  async getProducts(userId: string) {
    return db.query.businessProducts.findMany({
      where: and(
        eq(schema.businessProducts.userId, userId),
        isNull(schema.businessProducts.deletedAt)
      ),
      orderBy: (t, { asc }) => [asc(t.name)],
    });
  }

  async createProduct(userId: string, input: CreateProductInput) {
    const [product] = await db
      .insert(schema.businessProducts)
      .values({ userId, ...input })
      .returning();
    if (!product) throw AppError.internal("Failed to create product");
    return product;
  }

  async updateProduct(userId: string, productId: string, input: Partial<CreateProductInput>) {
    const existing = await db.query.businessProducts.findFirst({
      where: and(
        eq(schema.businessProducts.id, productId),
        eq(schema.businessProducts.userId, userId),
        isNull(schema.businessProducts.deletedAt)
      ),
    });
    if (!existing) throw AppError.notFound("Product", productId);

    const [updated] = await db
      .update(schema.businessProducts)
      .set({ ...input, updatedAt: new Date() })
      .where(eq(schema.businessProducts.id, productId))
      .returning();
    return updated;
  }

  async deleteProduct(userId: string, productId: string) {
    await db
      .update(schema.businessProducts)
      .set({ deletedAt: new Date(), updatedAt: new Date() })
      .where(
        and(
          eq(schema.businessProducts.id, productId),
          eq(schema.businessProducts.userId, userId)
        )
      );
  }

  // ── Sales ─────────────────────────────────────────────────────────────────

  async getSales(userId: string, from?: string, to?: string) {
    const conditions = [
      eq(schema.businessSales.userId, userId),
      isNull(schema.businessSales.deletedAt),
      ...(from ? [gte(schema.businessSales.saleDate, from)] : []),
      ...(to ? [lte(schema.businessSales.saleDate, to)] : []),
    ];

    return db.query.businessSales.findMany({
      where: and(...conditions),
      orderBy: (t, { desc }) => [desc(t.saleDate)],
    });
  }

  async createSale(userId: string, input: CreateSaleInput) {
    const { default: Decimal } = await import("decimal.js");
    const totalRevenue = new Decimal(input.quantity).mul(new Decimal(input.unitPrice)).toFixed(4);

    const [sale] = await db
      .insert(schema.businessSales)
      .values({ userId, ...input, totalRevenue })
      .returning();

    if (!sale) throw AppError.internal("Failed to create sale");
    return sale;
  }

  // ── Expenses ──────────────────────────────────────────────────────────────

  async getExpenses(userId: string, from?: string, to?: string) {
    const conditions = [
      eq(schema.businessExpenses.userId, userId),
      isNull(schema.businessExpenses.deletedAt),
      ...(from ? [gte(schema.businessExpenses.expenseDate, from)] : []),
      ...(to ? [lte(schema.businessExpenses.expenseDate, to)] : []),
    ];

    return db.query.businessExpenses.findMany({
      where: and(...conditions),
      orderBy: (t, { desc }) => [desc(t.expenseDate)],
    });
  }

  async createExpense(userId: string, input: CreateBusinessExpenseInput) {
    const [expense] = await db
      .insert(schema.businessExpenses)
      .values({ userId, ...input })
      .returning();

    if (!expense) throw AppError.internal("Failed to create expense");
    return expense;
  }

  // ── P&L Report ────────────────────────────────────────────────────────────

  async getPnLReport(userId: string, query: BusinessReportQuery) {
    const { month, year } = query;
    const monthStr = `${year}-${String(month).padStart(2, "0")}`;
    const from = `${monthStr}-01`;
    const to = dayjs(from).endOf("month").format("YYYY-MM-DD");

    const [salesRows, expenseRows] = await Promise.all([
      db
        .select({
          totalRevenue: sql<string>`coalesce(sum(total_revenue), 0)::text`,
          totalCogs: sql<string>`coalesce(sum(cogs), 0)::text`,
        })
        .from(schema.businessSales)
        .where(
          and(
            eq(schema.businessSales.userId, userId),
            isNull(schema.businessSales.deletedAt),
            gte(schema.businessSales.saleDate, from),
            lte(schema.businessSales.saleDate, to)
          )
        ),
      db
        .select({
          category: schema.businessExpenses.category,
          total: sql<string>`coalesce(sum(amount), 0)::text`,
        })
        .from(schema.businessExpenses)
        .where(
          and(
            eq(schema.businessExpenses.userId, userId),
            isNull(schema.businessExpenses.deletedAt),
            gte(schema.businessExpenses.expenseDate, from),
            lte(schema.businessExpenses.expenseDate, to)
          )
        )
        .groupBy(schema.businessExpenses.category),
    ]);

    const { default: Decimal } = await import("decimal.js");

    const totalRevenue = salesRows[0]?.totalRevenue ?? "0";
    const totalCogs = salesRows[0]?.totalCogs ?? "0";
    const gp = grossProfit(totalRevenue, totalCogs);
    const gm = grossMarginPercent(totalRevenue, totalCogs);

    const expenseMap = Object.fromEntries(expenseRows.map((r) => [r.category, r.total]));
    const operatingExpenses = ["operations", "marketing", "outsourcing", "other"]
      .reduce((sum, cat) => sum.add(new Decimal(expenseMap[cat] ?? "0")), new Decimal(0))
      .toFixed(4);
    const financialExpenses = expenseMap["loan_interest"] ?? "0";

    const np = netProfit(totalRevenue, totalCogs, operatingExpenses, financialExpenses);
    const npMargin = new Decimal(totalRevenue).gt(0)
      ? new Decimal(np).div(new Decimal(totalRevenue)).mul(100).toFixed(4)
      : "0.0000";

    // Cash flow: revenue inflows minus all expense outflows
    const totalExpensesCash = Object.values(expenseMap)
      .reduce((sum, v) => sum.add(new Decimal(v ?? "0")), new Decimal(0));
    const netCashFlow = new Decimal(totalRevenue).sub(totalExpensesCash).toFixed(4);

    return {
      period: { month, year },
      totalRevenue,
      totalCogs,
      grossProfit: gp,
      grossMargin: gm,
      totalOperatingExpenses: operatingExpenses,
      netProfit: np,
      netMargin: npMargin,
      cashInflow: totalRevenue,
      cashOutflow: totalExpensesCash.toFixed(4),
      netCashFlow,
      expenseBreakdown: expenseMap,
    };
  }

  // ── Payback Analysis ──────────────────────────────────────────────────────

  async getPaybackAnalysis(userId: string) {
    // Get monthly net cash flows for last 12 months
    const { default: Decimal } = await import("decimal.js");
    const now = dayjs();
    const monthlyFlows: string[] = [];

    for (let i = 11; i >= 0; i--) {
      const d = now.subtract(i, "month");
      const report = await this.getPnLReport(userId, {
        month: d.month() + 1,
        year: d.year(),
      });
      monthlyFlows.push(report.netCashFlow);
    }

    // Find total initial investment (sum of businessExpenses in first month that has investment)
    const firstMonth = monthlyFlows[0] ?? "0";
    const avgNetCashFlow = monthlyFlows
      .reduce((sum, v) => sum.add(new Decimal(v)), new Decimal(0))
      .div(monthlyFlows.length)
      .toFixed(4);

    // Approximate payback from total investments vs cumulative cash flow
    const totalInvestment = await db
      .select({ total: sql<string>`coalesce(sum(amount), 0)::text` })
      .from(schema.businessExpenses)
      .where(
        and(
          eq(schema.businessExpenses.userId, userId),
          isNull(schema.businessExpenses.deletedAt)
        )
      );

    const initialInvestment = totalInvestment[0]?.total ?? "0";
    const payback = paybackMonths(initialInvestment, monthlyFlows);
    const paybackDate = payback > 0
      ? now.subtract(12, "month").add(payback, "month").format("YYYY-MM-DD")
      : null;

    return {
      initialInvestment,
      averageMonthlyNetCashFlow: avgNetCashFlow,
      paybackMonths: payback,
      paybackDate,
      monthlyFlows,
    };
  }
}

export const businessService = new BusinessService();
