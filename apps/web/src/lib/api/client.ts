import type {
  ApiResponse,
  ApiError,
  User,
  Loan,
  LoanScheduleItem,
  LoanSimulationResult,
  LoanComparisonScenario,
  Goal,
  GoalContribution,
  Transaction,
  Budget,
  Account,
  DashboardSummary,
  PaginatedResult,
  WatchlistItem,
  PortfolioHolding,
  PortfolioTransaction,
  BusinessProduct,
  BusinessSale,
  BusinessExpense,
  BusinessPnLReport,
  PaybackAnalysis,
} from "@finapp/shared";
import type {
  RegisterInput,
  LoginInput,
  CreateLoanInput,
  LoanSimulationInput,
  LoanCompareInput,
  RecordLoanPaymentInput,
  CreateGoalInput,
  AddGoalContributionInput,
  CreateTransactionInput,
  ListTransactionsInput,
  CreateBudgetInput,
  AddWatchlistInput,
  PortfolioTransactionInput,
  CreateProductInput,
  CreateSaleInput,
  CreateBusinessExpenseInput,
  BusinessReportQuery,
} from "@finapp/shared";

const API_BASE = process.env["NEXT_PUBLIC_API_URL"] ?? "http://localhost:3001";

class ApiClient {
  private async request<T>(
    path: string,
    options: RequestInit = {}
  ): Promise<T> {
    const url = `${API_BASE}${path}`;

    const res = await fetch(url, {
      ...options,
      credentials: "include",
      headers: {
        "Content-Type": "application/json",
        ...options.headers,
      },
    });

    const data = (await res.json()) as ApiResponse<T> | ApiError;

    if (!data.success) {
      const err = data as ApiError;
      throw new ApiClientError(err.error.message, err.error.code, err.error.details);
    }

    return (data as ApiResponse<T>).data;
  }

  private get<T>(path: string) {
    return this.request<T>(path, { method: "GET" });
  }

  private post<T>(path: string, body?: unknown) {
    return this.request<T>(path, {
      method: "POST",
      ...(body ? { body: JSON.stringify(body) } : {}),
    });
  }

  private patch<T>(path: string, body: unknown) {
    return this.request<T>(path, { method: "PATCH", body: JSON.stringify(body) });
  }

  private delete<T>(path: string) {
    return this.request<T>(path, { method: "DELETE" });
  }

  // ── Auth ──────────────────────────────────────────────────────────────────

  auth = {
    register: (input: RegisterInput) =>
      this.post<{ user: User }>("/api/auth/register", input),

    login: (input: LoginInput) =>
      this.post<{ user: User }>("/api/auth/login", input),

    logout: () => this.post<null>("/api/auth/logout"),

    me: () => this.get<{ user: User }>("/api/auth/me"),
  };

  // ── Personal ──────────────────────────────────────────────────────────────

  personal = {
    getTransactions: (params?: Partial<ListTransactionsInput>) => {
      const qs = params ? "?" + new URLSearchParams(params as Record<string, string>).toString() : "";
      return this.get<PaginatedResult<Transaction>>(`/api/personal/transactions${qs}`);
    },

    createTransaction: (input: CreateTransactionInput) =>
      this.post<Transaction>("/api/personal/transactions", input),

    deleteTransaction: (id: string) =>
      this.delete<null>(`/api/personal/transactions/${id}`),

    getBudgets: (year: number, month: number) =>
      this.get<Budget[]>(`/api/personal/budgets?year=${year}&month=${month}`),

    createBudget: (input: CreateBudgetInput) =>
      this.post<Budget>("/api/personal/budgets", input),

    getAccounts: () => this.get<Account[]>("/api/personal/accounts"),

    getStats: (year: number, month: number) =>
      this.get<{ totalIncome: string; totalExpense: string; netCashFlow: string }>(
        `/api/personal/stats?year=${year}&month=${month}`
      ),
  };

  // ── Loans ─────────────────────────────────────────────────────────────────

  loans = {
    list: () => this.get<Loan[]>("/api/loans"),

    get: (id: string) => this.get<Loan>(`/api/loans/${id}`),

    create: (input: CreateLoanInput) =>
      this.post<Loan>("/api/loans", input),

    delete: (id: string) => this.delete<null>(`/api/loans/${id}`),

    getSchedule: (id: string) =>
      this.get<LoanScheduleItem[]>(`/api/loans/${id}/schedule`),

    simulate: (id: string, input: Omit<LoanSimulationInput, "loanId">) =>
      this.post<LoanSimulationResult>(`/api/loans/${id}/simulate`, input),

    recordPayment: (id: string, input: RecordLoanPaymentInput) =>
      this.post<{ success: boolean }>(`/api/loans/${id}/payments`, input),

    compare: (input: LoanCompareInput) =>
      this.post<LoanComparisonScenario[]>("/api/loans/compare", input),

    summary: () =>
      this.get<{ totalOutstanding: string; overdueCount: number; activeLoanCount: number }>(
        "/api/loans/summary"
      ),
  };

  // ── Goals ─────────────────────────────────────────────────────────────────

  goals = {
    list: () => this.get<Goal[]>("/api/goals"),

    get: (id: string) => this.get<Goal>(`/api/goals/${id}`),

    create: (input: CreateGoalInput) =>
      this.post<Goal>("/api/goals", input),

    addContribution: (id: string, input: AddGoalContributionInput) =>
      this.post<GoalContribution>(`/api/goals/${id}/contributions`, input),

    getContributions: (id: string) =>
      this.get<GoalContribution[]>(`/api/goals/${id}/contributions`),

    compoundCalculator: (params: {
      presentValue: string;
      annualReturnRate: string;
      monthlyContribution: string;
      months: number;
    }) => this.post<{ futureValue: string }>("/api/goals/compound-calculator", params),
  };

  // ── Invest ────────────────────────────────────────────────────────────────

  invest = {
    getWatchlist: () => this.get<WatchlistItem[]>("/api/invest/watchlist"),

    addToWatchlist: (input: AddWatchlistInput) =>
      this.post<WatchlistItem>("/api/invest/watchlist", input),

    removeFromWatchlist: (id: string) =>
      this.delete<null>(`/api/invest/watchlist/${id}`),

    getHoldings: () =>
      this.get<PortfolioHolding[]>("/api/invest/portfolio/holdings"),

    createPortfolioTransaction: (input: PortfolioTransactionInput) =>
      this.post<PortfolioTransaction>("/api/invest/portfolio/transactions", input),

    getPortfolioTransactions: () =>
      this.get<PortfolioTransaction[]>("/api/invest/portfolio/transactions"),

    getSymbol: (ticker: string) =>
      this.get<Record<string, unknown>>(`/api/invest/symbols/${ticker}`),
  };

  // ── Business ──────────────────────────────────────────────────────────────

  business = {
    getProducts: () => this.get<BusinessProduct[]>("/api/business/products"),

    createProduct: (input: CreateProductInput) =>
      this.post<BusinessProduct>("/api/business/products", input),

    getSales: () => this.get<BusinessSale[]>("/api/business/sales"),

    createSale: (input: CreateSaleInput) =>
      this.post<BusinessSale>("/api/business/sales", input),

    getExpenses: () => this.get<BusinessExpense[]>("/api/business/expenses"),

    createExpense: (input: CreateBusinessExpenseInput) =>
      this.post<BusinessExpense>("/api/business/expenses", input),

    getPnL: (query: BusinessReportQuery) =>
      this.get<BusinessPnLReport>(
        `/api/business/reports/pnl?month=${query.month}&year=${query.year}`
      ),

    getPaybackAnalysis: () =>
      this.get<PaybackAnalysis>("/api/business/reports/payback"),
  };

  // ── Dashboard ─────────────────────────────────────────────────────────────

  dashboard = {
    getSummary: (year: number, month: number) =>
      this.get<DashboardSummary>(
        `/api/dashboard/summary?year=${year}&month=${month}`
      ),
  };
}

export class ApiClientError extends Error {
  constructor(
    message: string,
    public readonly code: string,
    public readonly details?: Record<string, string[]>
  ) {
    super(message);
    this.name = "ApiClientError";
  }
}

export const apiClient = new ApiClient();
