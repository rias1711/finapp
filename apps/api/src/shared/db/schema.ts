import {
  pgTable,
  uuid,
  varchar,
  text,
  numeric,
  integer,
  boolean,
  timestamp,
  date,
  pgEnum,
  index,
  uniqueIndex,
} from "drizzle-orm/pg-core";
import { relations } from "drizzle-orm";

// ─── Helpers ─────────────────────────────────────────────────────────────────

const baseColumns = {
  id: uuid("id").primaryKey().defaultRandom(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  deletedAt: timestamp("deleted_at", { withTimezone: true }),
};

const money = (name: string) => numeric(name, { precision: 18, scale: 4 }).notNull().default("0");
const pct = (name: string) => numeric(name, { precision: 8, scale: 4 }).notNull().default("0");

// ─── Enums ───────────────────────────────────────────────────────────────────

export const domainEnum = pgEnum("domain", ["personal", "loan", "invest", "business"]);
export const txTypeEnum = pgEnum("tx_type", ["income", "expense"]);
export const accountTypeEnum = pgEnum("account_type", ["cash", "bank", "e_wallet"]);
export const loanTypeEnum = pgEnum("loan_type", ["personal", "mortgage", "auto", "installment", "business"]);
export const interestMethodEnum = pgEnum("interest_method", ["flat_rate", "reducing_balance"]);
export const paymentCycleEnum = pgEnum("payment_cycle", ["monthly", "quarterly", "biweekly"]);
export const loanStatusEnum = pgEnum("loan_status", ["active", "due_soon", "overdue", "closed"]);
export const goalStatusEnum = pgEnum("goal_status", ["on_track", "behind", "achieved", "paused"]);
export const txSideEnum = pgEnum("tx_side", ["buy", "sell"]);
export const bizExpenseCatEnum = pgEnum("biz_expense_cat", [
  "cogs", "operations", "marketing", "outsourcing", "loan_interest", "other"
]);

// ─── Auth (Lucia compatible) ─────────────────────────────────────────────────

export const users = pgTable("users", {
  id: uuid("id").primaryKey().defaultRandom(),
  email: varchar("email", { length: 255 }).notNull().unique(),
  hashedPassword: varchar("hashed_password", { length: 255 }).notNull(),
  name: varchar("name", { length: 100 }).notNull(),
  avatarUrl: varchar("avatar_url", { length: 500 }),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
}, (t) => ({
  emailIdx: uniqueIndex("users_email_idx").on(t.email),
}));

export const sessions = pgTable("sessions", {
  id: varchar("id", { length: 255 }).primaryKey(),
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
});

// ─── Audit Log ───────────────────────────────────────────────────────────────

export const auditLogs = pgTable("audit_logs", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id").notNull().references(() => users.id),
  action: varchar("action", { length: 100 }).notNull(),
  entity: varchar("entity", { length: 50 }).notNull(),
  entityId: uuid("entity_id"),
  payload: text("payload"), // JSON string
  ipAddress: varchar("ip_address", { length: 45 }),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
}, (t) => ({
  userIdx: index("audit_user_idx").on(t.userId),
  entityIdx: index("audit_entity_idx").on(t.entity, t.entityId),
}));

// ─── Personal Finance ────────────────────────────────────────────────────────

export const accounts = pgTable("accounts", {
  ...baseColumns,
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  name: varchar("name", { length: 100 }).notNull(),
  type: accountTypeEnum("type").notNull(),
  currency: varchar("currency", { length: 3 }).notNull().default("VND"),
  balance: money("balance"),
  isDefault: boolean("is_default").notNull().default(false),
}, (t) => ({
  userIdx: index("accounts_user_idx").on(t.userId),
}));

export const transactions = pgTable("transactions", {
  ...baseColumns,
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  accountId: uuid("account_id").notNull().references(() => accounts.id),
  domain: domainEnum("domain").notNull(),
  type: txTypeEnum("type").notNull(),
  amount: money("amount"),
  currency: varchar("currency", { length: 3 }).notNull().default("VND"),
  category: varchar("category", { length: 50 }).notNull(),
  description: text("description"),
  transactionDate: date("transaction_date").notNull(),
  referenceId: uuid("reference_id"),
}, (t) => ({
  userIdx: index("tx_user_idx").on(t.userId),
  dateIdx: index("tx_date_idx").on(t.transactionDate),
  domainIdx: index("tx_domain_idx").on(t.domain),
}));

export const budgets = pgTable("budgets", {
  ...baseColumns,
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  category: varchar("category", { length: 50 }).notNull(),
  amount: money("amount"),
  month: integer("month").notNull(),
  year: integer("year").notNull(),
}, (t) => ({
  userPeriodIdx: uniqueIndex("budgets_user_period_cat_idx").on(t.userId, t.year, t.month, t.category),
}));

// ─── Loans ───────────────────────────────────────────────────────────────────

export const loans = pgTable("loans", {
  ...baseColumns,
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  name: varchar("name", { length: 200 }).notNull(),
  loanType: loanTypeEnum("loan_type").notNull(),
  principal: money("principal"),
  annualInterestRate: pct("annual_interest_rate"),
  termMonths: integer("term_months").notNull(),
  startDate: date("start_date").notNull(),
  interestMethod: interestMethodEnum("interest_method").notNull(),
  paymentCycle: paymentCycleEnum("payment_cycle").notNull().default("monthly"),
  extraFees: money("extra_fees"),
  status: loanStatusEnum("status").notNull().default("active"),
  // snapshot computed at creation / recalc
  totalInterest: money("total_interest"),
  totalPayable: money("total_payable"),
  outstandingBalance: money("outstanding_balance"),
}, (t) => ({
  userIdx: index("loans_user_idx").on(t.userId),
}));

export const loanScheduleItems = pgTable("loan_schedule_items", {
  id: uuid("id").primaryKey().defaultRandom(),
  loanId: uuid("loan_id").notNull().references(() => loans.id, { onDelete: "cascade" }),
  userId: uuid("user_id").notNull(),
  period: integer("period").notNull(),
  dueDate: date("due_date").notNull(),
  principalPayment: money("principal_payment"),
  interestPayment: money("interest_payment"),
  totalPayment: money("total_payment"),
  remainingBalance: money("remaining_balance"),
  isPaid: boolean("is_paid").notNull().default(false),
  actualPaymentDate: date("actual_payment_date"),
  actualPaymentAmount: numeric("actual_payment_amount", { precision: 18, scale: 4 }),
}, (t) => ({
  loanPeriodIdx: uniqueIndex("schedule_loan_period_idx").on(t.loanId, t.period),
  userIdx: index("schedule_user_idx").on(t.userId),
}));

// ─── Goals ───────────────────────────────────────────────────────────────────

export const goals = pgTable("goals", {
  ...baseColumns,
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  name: varchar("name", { length: 200 }).notNull(),
  targetAmount: money("target_amount"),
  currentAmount: money("current_amount"),
  targetDate: date("target_date").notNull(),
  monthlyContribution: money("monthly_contribution"),
  assumedAnnualReturn: pct("assumed_annual_return"),
  status: goalStatusEnum("status").notNull().default("on_track"),
}, (t) => ({
  userIdx: index("goals_user_idx").on(t.userId),
}));

export const goalContributions = pgTable("goal_contributions", {
  ...baseColumns,
  goalId: uuid("goal_id").notNull().references(() => goals.id, { onDelete: "cascade" }),
  userId: uuid("user_id").notNull(),
  amount: money("amount"),
  contributionDate: date("contribution_date").notNull(),
  transactionId: uuid("transaction_id"),
  note: text("note"),
});

// ─── Investment ──────────────────────────────────────────────────────────────

export const watchlistItems = pgTable("watchlist_items", {
  ...baseColumns,
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  ticker: varchar("ticker", { length: 10 }).notNull(),
  exchange: varchar("exchange", { length: 20 }).notNull().default("HOSE"),
  note: text("note"),
}, (t) => ({
  userTickerIdx: uniqueIndex("watchlist_user_ticker_idx").on(t.userId, t.ticker),
}));

export const portfolioTransactions = pgTable("portfolio_transactions", {
  ...baseColumns,
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  ticker: varchar("ticker", { length: 10 }).notNull(),
  side: txSideEnum("side").notNull(),
  quantity: numeric("quantity", { precision: 18, scale: 4 }).notNull(),
  price: money("price"),
  fee: money("fee"),
  transactionDate: date("transaction_date").notNull(),
  note: text("note"),
}, (t) => ({
  userIdx: index("ptx_user_idx").on(t.userId),
  tickerIdx: index("ptx_ticker_idx").on(t.ticker),
}));

// ─── Business ────────────────────────────────────────────────────────────────

export const businessProducts = pgTable("business_products", {
  ...baseColumns,
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  name: varchar("name", { length: 200 }).notNull(),
  sku: varchar("sku", { length: 50 }),
  costPrice: money("cost_price"),
  sellingPrice: money("selling_price"),
  stockQuantity: numeric("stock_quantity", { precision: 18, scale: 4 }),
  unit: varchar("unit", { length: 20 }),
}, (t) => ({
  userIdx: index("bprod_user_idx").on(t.userId),
}));

export const businessSales = pgTable("business_sales", {
  ...baseColumns,
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  productId: uuid("product_id").references(() => businessProducts.id),
  description: text("description").notNull(),
  quantity: numeric("quantity", { precision: 18, scale: 4 }).notNull(),
  unitPrice: money("unit_price"),
  totalRevenue: money("total_revenue"),
  cogs: money("cogs"),
  saleDate: date("sale_date").notNull(),
}, (t) => ({
  userIdx: index("bsale_user_idx").on(t.userId),
  dateIdx: index("bsale_date_idx").on(t.saleDate),
}));

export const businessExpenses = pgTable("business_expenses", {
  ...baseColumns,
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  category: bizExpenseCatEnum("category").notNull(),
  description: text("description").notNull(),
  amount: money("amount"),
  expenseDate: date("expense_date").notNull(),
  referenceId: varchar("reference_id", { length: 255 }),
}, (t) => ({
  userIdx: index("bexp_user_idx").on(t.userId),
  dateIdx: index("bexp_date_idx").on(t.expenseDate),
}));

// ─── Relations ───────────────────────────────────────────────────────────────

export const usersRelations = relations(users, ({ many }) => ({
  sessions: many(sessions),
  accounts: many(accounts),
  transactions: many(transactions),
  budgets: many(budgets),
  loans: many(loans),
  goals: many(goals),
  watchlistItems: many(watchlistItems),
  portfolioTransactions: many(portfolioTransactions),
  businessProducts: many(businessProducts),
  businessSales: many(businessSales),
  businessExpenses: many(businessExpenses),
}));

export const loansRelations = relations(loans, ({ many }) => ({
  scheduleItems: many(loanScheduleItems),
}));

export const goalsRelations = relations(goals, ({ many }) => ({
  contributions: many(goalContributions),
}));
