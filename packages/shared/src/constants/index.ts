export const CURRENCY_DEFAULT = "VND";

export const PERSONAL_CATEGORIES = {
  income: ["salary", "bonus", "investment_return", "other_income"],
  expense: ["food", "housing", "transport", "shopping", "entertainment", "debt_payment", "saving", "healthcare", "education", "other_expense"],
} as const;

export const BUSINESS_EXPENSE_CATEGORIES = [
  "cogs", "operations", "marketing", "outsourcing", "loan_interest", "other"
] as const;

export const LOAN_STATUS_LABELS: Record<string, string> = {
  active: "Đang trả",
  due_soon: "Sắp đến hạn",
  overdue: "Quá hạn",
  closed: "Đã tất toán",
};

export const ALERT_THRESHOLDS = {
  HIGH_DEBT_TO_INCOME: 0.4,      // 40% → warning
  CRITICAL_DEBT_TO_INCOME: 0.6,  // 60% → danger
  GOAL_BEHIND_DAYS: 30,
  LOAN_DUE_SOON_DAYS: 7,
} as const;

export const API_ROUTES = {
  AUTH: {
    REGISTER: "/api/auth/register",
    LOGIN: "/api/auth/login",
    LOGOUT: "/api/auth/logout",
    REFRESH: "/api/auth/refresh",
    ME: "/api/auth/me",
  },
  PERSONAL: {
    TRANSACTIONS: "/api/personal/transactions",
    BUDGETS: "/api/personal/budgets",
    ACCOUNTS: "/api/personal/accounts",
    STATS: "/api/personal/stats",
  },
  LOANS: {
    BASE: "/api/loans",
    SCHEDULE: (id: string) => `/api/loans/${id}/schedule`,
    SIMULATE: (id: string) => `/api/loans/${id}/simulate`,
    PAYMENT: (id: string) => `/api/loans/${id}/payments`,
    COMPARE: "/api/loans/compare",
    SUMMARY: "/api/loans/summary",
  },
  GOALS: {
    BASE: "/api/goals",
    CONTRIBUTIONS: (id: string) => `/api/goals/${id}/contributions`,
    COMPOUND_CALC: "/api/goals/compound-calculator",
  },
  INVEST: {
    WATCHLIST: "/api/invest/watchlist",
    PORTFOLIO_TRANSACTIONS: "/api/invest/portfolio/transactions",
    HOLDINGS: "/api/invest/portfolio/holdings",
    VALUATION: "/api/invest/portfolio/valuation",
    NEWS: "/api/invest/news",
    EVENTS: "/api/invest/events",
    SYMBOL: (ticker: string) => `/api/invest/symbols/${ticker}`,
  },
  BUSINESS: {
    PRODUCTS: "/api/business/products",
    SALES: "/api/business/sales",
    EXPENSES: "/api/business/expenses",
    PNL: "/api/business/reports/pnl",
    CASHFLOW: "/api/business/reports/cashflow",
    PAYBACK: "/api/business/reports/payback",
  },
  DASHBOARD: {
    SUMMARY: "/api/dashboard/summary",
  },
} as const;
