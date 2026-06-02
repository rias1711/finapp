"use client";

import { useQuery, useMutation, useQueryClient, useQueries } from "@tanstack/react-query";
import dayjs from "dayjs";
import { apiClient } from "@/lib/api/client";
import type { CreateTransactionInput, ListTransactionsInput } from "@finapp/shared";

// ─── Query Keys ───────────────────────────────────────────────────────────────

export const personalKeys = {
  all: ["personal"] as const,
  transactions: (params?: Partial<ListTransactionsInput>) =>
    [...personalKeys.all, "transactions", params] as const,
  budgets: (year: number, month: number) =>
    [...personalKeys.all, "budgets", year, month] as const,
  accounts: () => [...personalKeys.all, "accounts"] as const,
  stats: (year: number, month: number) =>
    [...personalKeys.all, "stats", year, month] as const,
};

// ─── Transactions ─────────────────────────────────────────────────────────────

export function useTransactions(params?: Partial<ListTransactionsInput>) {
  return useQuery({
    queryKey: personalKeys.transactions(params),
    queryFn: () => apiClient.personal.getTransactions(params),
  });
}

export function useCreateTransaction() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateTransactionInput) =>
      apiClient.personal.createTransaction(input),
    onSuccess: () => {
      // Invalidate all transaction queries and stats
      qc.invalidateQueries({ queryKey: personalKeys.all });
    },
  });
}

export function useDeleteTransaction() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => apiClient.personal.deleteTransaction(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: personalKeys.all });
    },
  });
}

// ─── Accounts ─────────────────────────────────────────────────────────────────

export function useAccounts() {
  return useQuery({
    queryKey: personalKeys.accounts(),
    queryFn: () => apiClient.personal.getAccounts(),
    staleTime: 5 * 60 * 1000,
  });
}

// ─── Budgets ──────────────────────────────────────────────────────────────────

export function useBudgets(year: number, month: number) {
  return useQuery({
    queryKey: personalKeys.budgets(year, month),
    queryFn: () => apiClient.personal.getBudgets(year, month),
  });
}

// ─── Stats ────────────────────────────────────────────────────────────────────

export function usePersonalStats(year: number, month: number) {
  return useQuery({
    queryKey: personalKeys.stats(year, month),
    queryFn: () => apiClient.personal.getStats(year, month),
  });
}

// ─── Cashflow History (last 6 months) ─────────────────────────────────────────

export function useCashflowHistory() {
  const now = dayjs();

  const periods = Array.from({ length: 6 }, (_, i) => {
    const d = now.subtract(5 - i, "month");
    return {
      year: d.year(),
      month: d.month() + 1,
      label: `T${d.month() + 1}`,
    };
  });

  const results = useQueries({
    queries: periods.map(({ year, month }) => ({
      queryKey: personalKeys.stats(year, month),
      queryFn: () => apiClient.personal.getStats(year, month),
      staleTime: 5 * 60 * 1000,
    })),
  });

  return periods.map((period, i) => ({
    month: period.label,
    income: parseFloat(results[i]?.data?.totalIncome ?? "0") / 1_000_000,
    expense: parseFloat(results[i]?.data?.totalExpense ?? "0") / 1_000_000,
  }));
}
