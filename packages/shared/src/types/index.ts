// ─── Common ─────────────────────────────────────────────────────────────────

export type UUID = string;
export type ISODate = string; // "YYYY-MM-DD"
export type ISODateTime = string; // ISO 8601

export type Domain = "personal" | "loan" | "invest" | "business";

export interface BaseEntity {
  id: UUID;
  createdAt: ISODateTime;
  updatedAt: ISODateTime;
  deletedAt: ISODateTime | null;
}

export interface PaginationParams {
  page: number;
  limit: number;
}

export interface PaginatedResult<T> {
  data: T[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface ApiResponse<T> {
  success: true;
  data: T;
}

export interface ApiError {
  success: false;
  error: {
    code: string;
    message: string;
    details?: Record<string, string[]>;
  };
}

// ─── Auth ────────────────────────────────────────────────────────────────────

export interface User extends BaseEntity {
  email: string;
  name: string;
  avatarUrl: string | null;
}

export interface Session {
  id: string;
  userId: UUID;
  expiresAt: ISODateTime;
}

export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
}

// ─── Personal Finance ────────────────────────────────────────────────────────

export type AccountType = "cash" | "bank" | "e_wallet";
export type TransactionType = "income" | "expense";
export type PersonalCategory =
  | "salary"
  | "bonus"
  | "investment_return"
  | "other_income"
  | "food"
  | "housing"
  | "transport"
  | "shopping"
  | "entertainment"
  | "debt_payment"
  | "saving"
  | "healthcare"
  | "education"
  | "other_expense";

export interface Account extends BaseEntity {
  userId: UUID;
  name: string;
  type: AccountType;
  currency: string;
  balance: string; // numeric string to avoid float issues
  isDefault: boolean;
}

export interface Transaction extends BaseEntity {
  userId: UUID;
  accountId: UUID;
  domain: Domain;
  type: TransactionType;
  amount: string; // numeric string
  currency: string;
  category: string;
  description: string | null;
  transactionDate: ISODate;
  referenceId: string | null; // link to loan/goal/business entity
}

export interface Budget extends BaseEntity {
  userId: UUID;
  category: string;
  amount: string;
  month: number; // 1-12
  year: number;
  spent: string; // computed
  remaining: string; // computed
}

// ─── Loan ────────────────────────────────────────────────────────────────────

export type LoanType =
  | "personal"
  | "mortgage"
  | "auto"
  | "installment"
  | "business";

export type InterestMethod =
  | "flat_rate"       // dư nợ ban đầu
  | "reducing_balance"; // dư nợ giảm dần

export type PaymentCycle = "monthly" | "quarterly" | "biweekly";
export type LoanStatus = "active" | "due_soon" | "overdue" | "closed";

export interface Loan extends BaseEntity {
  userId: UUID;
  name: string;
  loanType: LoanType;
  principal: string;        // số tiền vay gốc
  annualInterestRate: string; // % per year
  termMonths: number;
  startDate: ISODate;
  interestMethod: InterestMethod;
  paymentCycle: PaymentCycle;
  extraFees: string;
  status: LoanStatus;
  // computed fields
  totalInterest: string;
  totalPayable: string;
  outstandingBalance: string;
}

export interface LoanScheduleItem {
  period: number;
  dueDate: ISODate;
  principalPayment: string;
  interestPayment: string;
  totalPayment: string;
  remainingBalance: string;
  isPaid: boolean;
  actualPaymentDate: ISODate | null;
  actualPaymentAmount: string | null;
}

export interface LoanSimulationResult {
  originalTotalInterest: string;
  newTotalInterest: string;
  interestSaved: string;
  periodsReduced: number;
  newTermMonths: number;
  newSchedule: LoanScheduleItem[];
}

export interface LoanComparisonScenario {
  label: string;
  principal: string;
  annualInterestRate: string;
  termMonths: number;
  interestMethod: InterestMethod;
  monthlyPayment: string;
  totalInterest: string;
  totalPayable: string;
}

// ─── Goals ───────────────────────────────────────────────────────────────────

export type GoalStatus = "on_track" | "behind" | "achieved" | "paused";

export interface Goal extends BaseEntity {
  userId: UUID;
  name: string;
  targetAmount: string;
  currentAmount: string;
  targetDate: ISODate;
  monthlyContribution: string;
  assumedAnnualReturn: string; // % per year
  status: GoalStatus;
  // computed
  requiredMonthlyContribution: string;
  projectedFutureValue: string;
  progressPercent: number;
}

export interface GoalContribution extends BaseEntity {
  goalId: UUID;
  userId: UUID;
  amount: string;
  contributionDate: ISODate;
  transactionId: UUID | null;
  note: string | null;
}

// ─── Investment ──────────────────────────────────────────────────────────────

export type TransactionSide = "buy" | "sell";

export interface WatchlistItem extends BaseEntity {
  userId: UUID;
  ticker: string;
  exchange: string;
  note: string | null;
}

export interface PortfolioHolding {
  userId: UUID;
  ticker: string;
  exchange: string;
  quantity: string;
  averageCost: string;
  currentPrice: string | null;
  marketValue: string | null;
  unrealizedPnL: string | null;
  unrealizedPnLPercent: string | null;
}

export interface PortfolioTransaction extends BaseEntity {
  userId: UUID;
  ticker: string;
  side: TransactionSide;
  quantity: string;
  price: string;
  fee: string;
  transactionDate: ISODate;
  note: string | null;
}

// ─── Business ────────────────────────────────────────────────────────────────

export type BusinessExpenseCategory =
  | "cogs"          // giá vốn
  | "operations"    // vận hành
  | "marketing"
  | "outsourcing"   // thuê ngoài
  | "loan_interest" // lãi vay
  | "other";

export interface BusinessProduct extends BaseEntity {
  userId: UUID;
  name: string;
  sku: string | null;
  costPrice: string;  // giá nhập / giá vốn
  sellingPrice: string;
  stockQuantity: string | null; // null nếu là service
  unit: string | null;
}

export interface BusinessSale extends BaseEntity {
  userId: UUID;
  productId: UUID | null;
  description: string;
  quantity: string;
  unitPrice: string;
  totalRevenue: string;
  cogs: string; // giá vốn hàng bán
  saleDate: ISODate;
}

export interface BusinessExpense extends BaseEntity {
  userId: UUID;
  category: BusinessExpenseCategory;
  description: string;
  amount: string;
  expenseDate: ISODate;
  referenceId: string | null;
}

export interface BusinessPnLReport {
  period: { month: number; year: number };
  totalRevenue: string;
  totalCogs: string;
  grossProfit: string;
  grossMargin: string; // percent
  totalOperatingExpenses: string;
  netProfit: string;
  netMargin: string; // percent
  cashInflow: string;
  cashOutflow: string;
  netCashFlow: string;
}

export interface PaybackAnalysis {
  initialInvestment: string;
  averageMonthlyNetCashFlow: string;
  paybackMonths: number;
  paybackDate: ISODate;
}

// ─── Dashboard ───────────────────────────────────────────────────────────────

export interface DashboardSummary {
  period: { month: number; year: number };
  personal: {
    totalIncome: string;
    totalExpense: string;
    netCashFlow: string;
    savingsRate: string;
  };
  loans: {
    totalOutstanding: string;
    thisMonthPayable: string;
    debtToIncomeRatio: string;
    overdueCount: number;
  };
  goals: {
    activeCount: number;
    behindCount: number;
    totalTargetAmount: string;
    totalCurrentAmount: string;
  };
  investment: {
    totalMarketValue: string;
    totalUnrealizedPnL: string;
    totalUnrealizedPnLPercent: string;
  };
  business: {
    monthlyRevenue: string;
    monthlyGrossProfit: string;
    monthlyNetProfit: string;
    netCashFlow: string;
  };
  alerts: DashboardAlert[];
}

export type AlertSeverity = "info" | "warning" | "danger";
export type AlertType =
  | "high_debt_ratio"
  | "goal_behind"
  | "loan_due_soon"
  | "loan_overdue"
  | "negative_cash_flow"
  | "budget_exceeded";

export interface DashboardAlert {
  type: AlertType;
  severity: AlertSeverity;
  message: string;
  referenceId: string | null;
}
