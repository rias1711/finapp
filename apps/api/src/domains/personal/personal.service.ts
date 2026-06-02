import { eq, and, isNull, gte, lte, sql } from "drizzle-orm";
import { db, schema } from "../../shared/db/index.js";
import { AppError } from "../../shared/errors/index.js";
import type {
  CreateTransactionInput,
  UpdateTransactionInput,
  ListTransactionsInput,
  CreateBudgetInput,
  CreateAccountInput,
} from "@finapp/shared";

export class PersonalService {
  // ── Accounts ──────────────────────────────────────────────────────────────

  async getAccounts(userId: string) {
    return db.query.accounts.findMany({
      where: and(eq(schema.accounts.userId, userId), isNull(schema.accounts.deletedAt)),
      orderBy: (t, { asc }) => [asc(t.createdAt)],
    });
  }

  async createAccount(userId: string, input: CreateAccountInput) {
    // If this is set as default, unset others
    if (input.isDefault) {
      await db
        .update(schema.accounts)
        .set({ isDefault: false, updatedAt: new Date() })
        .where(eq(schema.accounts.userId, userId));
    }

    const [account] = await db
      .insert(schema.accounts)
      .values({ userId, ...input })
      .returning();

    if (!account) throw AppError.internal("Failed to create account");
    return account;
  }

  // ── Transactions ──────────────────────────────────────────────────────────

  async listTransactions(userId: string, params: ListTransactionsInput) {
    const { page, limit, domain, type, category, accountId, from, to } = params;
    const offset = (page - 1) * limit;

    const conditions = [
      eq(schema.transactions.userId, userId),
      isNull(schema.transactions.deletedAt),
      ...(domain ? [eq(schema.transactions.domain, domain)] : []),
      ...(type ? [eq(schema.transactions.type, type)] : []),
      ...(category ? [eq(schema.transactions.category, category)] : []),
      ...(accountId ? [eq(schema.transactions.accountId, accountId)] : []),
      ...(from ? [gte(schema.transactions.transactionDate, from)] : []),
      ...(to ? [lte(schema.transactions.transactionDate, to)] : []),
    ];

    const [rows, [countRow]] = await Promise.all([
      db.query.transactions.findMany({
        where: and(...conditions),
        orderBy: (t, { desc }) => [desc(t.transactionDate), desc(t.createdAt)],
        limit,
        offset,
      }),
      db
        .select({ count: sql<number>`count(*)::int` })
        .from(schema.transactions)
        .where(and(...conditions)),
    ]);

    const total = countRow?.count ?? 0;

    return {
      data: rows,
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    };
  }

  async createTransaction(userId: string, input: CreateTransactionInput) {
    // Verify account belongs to user
    const account = await db.query.accounts.findFirst({
      where: and(
        eq(schema.accounts.id, input.accountId),
        eq(schema.accounts.userId, userId),
        isNull(schema.accounts.deletedAt)
      ),
    });

    if (!account) throw AppError.notFound("Account", input.accountId);

    const [tx] = await db
      .insert(schema.transactions)
      .values({ userId, ...input })
      .returning();

    if (!tx) throw AppError.internal("Failed to create transaction");

    // Update account balance
    const { default: Decimal } = await import("decimal.js");
    const delta = input.type === "income"
      ? new Decimal(input.amount)
      : new Decimal(input.amount).neg();

    await db
      .update(schema.accounts)
      .set({
        balance: sql`${schema.accounts.balance} + ${delta.toFixed(4)}`,
        updatedAt: new Date(),
      })
      .where(eq(schema.accounts.id, input.accountId));

    return tx;
  }

  async updateTransaction(userId: string, txId: string, input: UpdateTransactionInput) {
    const existing = await db.query.transactions.findFirst({
      where: and(
        eq(schema.transactions.id, txId),
        eq(schema.transactions.userId, userId),
        isNull(schema.transactions.deletedAt)
      ),
    });

    if (!existing) throw AppError.notFound("Transaction", txId);

    const [updated] = await db
      .update(schema.transactions)
      .set({ ...input, updatedAt: new Date() })
      .where(eq(schema.transactions.id, txId))
      .returning();

    return updated;
  }

  async softDeleteTransaction(userId: string, txId: string) {
    const existing = await db.query.transactions.findFirst({
      where: and(
        eq(schema.transactions.id, txId),
        eq(schema.transactions.userId, userId),
        isNull(schema.transactions.deletedAt)
      ),
    });

    if (!existing) throw AppError.notFound("Transaction", txId);

    await db
      .update(schema.transactions)
      .set({ deletedAt: new Date(), updatedAt: new Date() })
      .where(eq(schema.transactions.id, txId));
  }

  // ── Budgets ───────────────────────────────────────────────────────────────

  async getBudgets(userId: string, year: number, month: number) {
    const budgets = await db.query.budgets.findMany({
      where: and(
        eq(schema.budgets.userId, userId),
        eq(schema.budgets.year, year),
        eq(schema.budgets.month, month),
        isNull(schema.budgets.deletedAt)
      ),
    });

    // Compute spent per category from transactions
    const monthStr = `${year}-${String(month).padStart(2, "0")}`;
    const spentRows = await db
      .select({
        category: schema.transactions.category,
        spent: sql<string>`sum(${schema.transactions.amount})::text`,
      })
      .from(schema.transactions)
      .where(
        and(
          eq(schema.transactions.userId, userId),
          eq(schema.transactions.type, "expense"),
          isNull(schema.transactions.deletedAt),
          sql`to_char(${schema.transactions.transactionDate}, 'YYYY-MM') = ${monthStr}`
        )
      )
      .groupBy(schema.transactions.category);

    const spentMap = Object.fromEntries(spentRows.map((r) => [r.category, r.spent ?? "0"]));

    const { default: Decimal } = await import("decimal.js");

    return budgets.map((b) => {
      const spent = spentMap[b.category] ?? "0";
      const remaining = new Decimal(b.amount).sub(new Decimal(spent)).toFixed(4);
      return { ...b, spent, remaining };
    });
  }

  async createBudget(userId: string, input: CreateBudgetInput) {
    // Upsert: replace if same user/month/year/category
    const existing = await db.query.budgets.findFirst({
      where: and(
        eq(schema.budgets.userId, userId),
        eq(schema.budgets.year, input.year),
        eq(schema.budgets.month, input.month),
        eq(schema.budgets.category, input.category),
        isNull(schema.budgets.deletedAt)
      ),
    });

    if (existing) {
      const [updated] = await db
        .update(schema.budgets)
        .set({ amount: input.amount, updatedAt: new Date() })
        .where(eq(schema.budgets.id, existing.id))
        .returning();
      return updated;
    }

    const [budget] = await db
      .insert(schema.budgets)
      .values({ userId, ...input })
      .returning();

    return budget;
  }

  // ── Monthly Stats ─────────────────────────────────────────────────────────

  async getMonthlyStats(userId: string, year: number, month: number) {
    const monthStr = `${year}-${String(month).padStart(2, "0")}`;

    const rows = await db
      .select({
        type: schema.transactions.type,
        total: sql<string>`coalesce(sum(${schema.transactions.amount}), 0)::text`,
      })
      .from(schema.transactions)
      .where(
        and(
          eq(schema.transactions.userId, userId),
          eq(schema.transactions.domain, "personal"),
          isNull(schema.transactions.deletedAt),
          sql`to_char(${schema.transactions.transactionDate}, 'YYYY-MM') = ${monthStr}`
        )
      )
      .groupBy(schema.transactions.type);

    const { default: Decimal } = await import("decimal.js");
    const totalIncome = rows.find((r) => r.type === "income")?.total ?? "0";
    const totalExpense = rows.find((r) => r.type === "expense")?.total ?? "0";
    const netCashFlow = new Decimal(totalIncome).sub(new Decimal(totalExpense)).toFixed(4);
    const savingsRate = new Decimal(totalIncome).gt(0)
      ? new Decimal(netCashFlow).div(new Decimal(totalIncome)).mul(100).toFixed(4)
      : "0.0000";

    return { totalIncome, totalExpense, netCashFlow, savingsRate };
  }

  // ── Category breakdown ────────────────────────────────────────────────────

  async getCategoryBreakdown(userId: string, year: number, month: number) {
    const monthStr = `${year}-${String(month).padStart(2, "0")}`;

    return db
      .select({
        category: schema.transactions.category,
        type: schema.transactions.type,
        total: sql<string>`sum(${schema.transactions.amount})::text`,
      })
      .from(schema.transactions)
      .where(
        and(
          eq(schema.transactions.userId, userId),
          eq(schema.transactions.domain, "personal"),
          isNull(schema.transactions.deletedAt),
          sql`to_char(${schema.transactions.transactionDate}, 'YYYY-MM') = ${monthStr}`
        )
      )
      .groupBy(schema.transactions.category, schema.transactions.type)
      .orderBy(sql`sum(${schema.transactions.amount}) desc`);
  }
}

export const personalService = new PersonalService();
