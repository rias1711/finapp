import { z } from "zod";

// ─── Helpers ─────────────────────────────────────────────────────────────────

const numericString = z
  .string()
  .regex(/^\d+(\.\d{1,4})?$/, "Must be a valid numeric string with up to 4 decimal places");

const isoDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Must be YYYY-MM-DD");

const percentString = z
  .string()
  .regex(/^\d+(\.\d{1,4})?$/, "Must be a percentage like '12.5'");

// ─── Auth ────────────────────────────────────────────────────────────────────

export const RegisterSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8, "Password must be at least 8 characters"),
  name: z.string().min(1).max(100),
});

export const LoginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

export const RefreshTokenSchema = z.object({
  refreshToken: z.string().min(1),
});

export type RegisterInput = z.infer<typeof RegisterSchema>;
export type LoginInput = z.infer<typeof LoginSchema>;
export type RefreshTokenInput = z.infer<typeof RefreshTokenSchema>;

// ─── Account ─────────────────────────────────────────────────────────────────

export const CreateAccountSchema = z.object({
  name: z.string().min(1).max(100),
  type: z.enum(["cash", "bank", "e_wallet"]),
  currency: z.string().length(3).default("VND"),
  balance: numericString.default("0"),
  isDefault: z.boolean().default(false),
});

export type CreateAccountInput = z.infer<typeof CreateAccountSchema>;

// ─── Transaction ─────────────────────────────────────────────────────────────

export const CreateTransactionSchema = z.object({
  accountId: z.string().uuid(),
  domain: z.enum(["personal", "loan", "invest", "business"]),
  type: z.enum(["income", "expense"]),
  amount: numericString,
  currency: z.string().length(3).default("VND"),
  category: z.string().min(1).max(50),
  description: z.string().max(500).nullish(),
  transactionDate: isoDate,
  referenceId: z.string().uuid().nullish(),
});

export const UpdateTransactionSchema = CreateTransactionSchema.partial();

export const ListTransactionsSchema = z.object({
  page: z.coerce.number().min(1).default(1),
  limit: z.coerce.number().min(1).max(100).default(20),
  domain: z.enum(["personal", "loan", "invest", "business"]).optional(),
  type: z.enum(["income", "expense"]).optional(),
  category: z.string().optional(),
  accountId: z.string().uuid().optional(),
  from: isoDate.optional(),
  to: isoDate.optional(),
});

export type CreateTransactionInput = z.infer<typeof CreateTransactionSchema>;
export type UpdateTransactionInput = z.infer<typeof UpdateTransactionSchema>;
export type ListTransactionsInput = z.infer<typeof ListTransactionsSchema>;

// ─── Budget ──────────────────────────────────────────────────────────────────

export const CreateBudgetSchema = z.object({
  category: z.string().min(1).max(50),
  amount: numericString,
  month: z.number().min(1).max(12),
  year: z.number().min(2020).max(2100),
});

export type CreateBudgetInput = z.infer<typeof CreateBudgetSchema>;

// ─── Loan ────────────────────────────────────────────────────────────────────

export const CreateLoanSchema = z.object({
  name: z.string().min(1).max(200),
  loanType: z.enum(["personal", "mortgage", "auto", "installment", "business"]),
  principal: numericString,
  annualInterestRate: percentString,
  termMonths: z.number().int().min(1).max(360),
  startDate: isoDate,
  interestMethod: z.enum(["flat_rate", "reducing_balance"]),
  paymentCycle: z.enum(["monthly", "quarterly", "biweekly"]).default("monthly"),
  extraFees: numericString.default("0"),
});

export const UpdateLoanSchema = CreateLoanSchema.partial();

export const LoanSimulationSchema = z.object({
  loanId: z.string().uuid(),
  extraPaymentPerPeriod: numericString.optional(),
  oneTimePayment: z.object({
    amount: numericString,
    atPeriod: z.number().int().min(1),
  }).optional(),
}).refine(
  (d) => d.extraPaymentPerPeriod !== undefined || d.oneTimePayment !== undefined,
  { message: "Must provide either extraPaymentPerPeriod or oneTimePayment" }
);

export const LoanCompareSchema = z.object({
  scenarios: z.array(
    z.object({
      label: z.string(),
      principal: numericString,
      annualInterestRate: percentString,
      termMonths: z.number().int().min(1).max(360),
      interestMethod: z.enum(["flat_rate", "reducing_balance"]),
    })
  ).min(2).max(4),
});

export const RecordLoanPaymentSchema = z.object({
  period: z.number().int().min(1),
  actualPaymentDate: isoDate,
  actualPaymentAmount: numericString,
});

export type CreateLoanInput = z.infer<typeof CreateLoanSchema>;
export type UpdateLoanInput = z.infer<typeof UpdateLoanSchema>;
export type LoanSimulationInput = z.infer<typeof LoanSimulationSchema>;
export type LoanCompareInput = z.infer<typeof LoanCompareSchema>;
export type RecordLoanPaymentInput = z.infer<typeof RecordLoanPaymentSchema>;

// ─── Goal ────────────────────────────────────────────────────────────────────

export const CreateGoalSchema = z.object({
  name: z.string().min(1).max(200),
  targetAmount: numericString,
  currentAmount: numericString.default("0"),
  targetDate: isoDate,
  monthlyContribution: numericString.default("0"),
  assumedAnnualReturn: percentString.default("0"),
});

export const AddGoalContributionSchema = z.object({
  amount: numericString,
  contributionDate: isoDate,
  transactionId: z.string().uuid().nullish(),
  note: z.string().max(500).nullish(),
});

export type CreateGoalInput = z.infer<typeof CreateGoalSchema>;
export type AddGoalContributionInput = z.infer<typeof AddGoalContributionSchema>;

// ─── Investment ──────────────────────────────────────────────────────────────

export const AddWatchlistSchema = z.object({
  ticker: z.string().min(1).max(10).toUpperCase(),
  exchange: z.string().default("HOSE"),
  note: z.string().max(500).nullish(),
});

export const PortfolioTransactionSchema = z.object({
  ticker: z.string().min(1).max(10).toUpperCase(),
  side: z.enum(["buy", "sell"]),
  quantity: numericString,
  price: numericString,
  fee: numericString.default("0"),
  transactionDate: isoDate,
  note: z.string().max(500).nullish(),
});

export type AddWatchlistInput = z.infer<typeof AddWatchlistSchema>;
export type PortfolioTransactionInput = z.infer<typeof PortfolioTransactionSchema>;

// ─── Business ────────────────────────────────────────────────────────────────

export const CreateProductSchema = z.object({
  name: z.string().min(1).max(200),
  sku: z.string().max(50).nullish(),
  costPrice: numericString,
  sellingPrice: numericString,
  stockQuantity: numericString.nullish(),
  unit: z.string().max(20).nullish(),
});

export const CreateSaleSchema = z.object({
  productId: z.string().uuid().nullish(),
  description: z.string().min(1).max(500),
  quantity: numericString,
  unitPrice: numericString,
  cogs: numericString,
  saleDate: isoDate,
});

export const CreateBusinessExpenseSchema = z.object({
  category: z.enum(["cogs", "operations", "marketing", "outsourcing", "loan_interest", "other"]),
  description: z.string().min(1).max(500),
  amount: numericString,
  expenseDate: isoDate,
  referenceId: z.string().nullish(),
});

export const BusinessReportQuerySchema = z.object({
  month: z.coerce.number().min(1).max(12),
  year: z.coerce.number().min(2020).max(2100),
});

export type CreateProductInput = z.infer<typeof CreateProductSchema>;
export type CreateSaleInput = z.infer<typeof CreateSaleSchema>;
export type CreateBusinessExpenseInput = z.infer<typeof CreateBusinessExpenseSchema>;
export type BusinessReportQuery = z.infer<typeof BusinessReportQuerySchema>;
