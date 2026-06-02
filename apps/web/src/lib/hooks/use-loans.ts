"use client";

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiClient } from "../api/client";
import type { CreateLoanInput, LoanSimulationInput, LoanCompareInput, RecordLoanPaymentInput } from "@finapp/shared";

export const loanKeys = {
  all: ["loans"] as const,
  lists: () => [...loanKeys.all, "list"] as const,
  detail: (id: string) => [...loanKeys.all, "detail", id] as const,
  schedule: (id: string) => [...loanKeys.all, "schedule", id] as const,
  summary: () => [...loanKeys.all, "summary"] as const,
};

export function useLoans() {
  return useQuery({
    queryKey: loanKeys.lists(),
    queryFn: () => apiClient.loans.list(),
  });
}

export function useLoan(id: string) {
  return useQuery({
    queryKey: loanKeys.detail(id),
    queryFn: () => apiClient.loans.get(id),
    enabled: !!id,
  });
}

export function useLoanSchedule(id: string) {
  return useQuery({
    queryKey: loanKeys.schedule(id),
    queryFn: () => apiClient.loans.getSchedule(id),
    enabled: !!id,
  });
}

export function useLoansSummary() {
  return useQuery({
    queryKey: loanKeys.summary(),
    queryFn: () => apiClient.loans.summary(),
  });
}

export function useCreateLoan() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateLoanInput) => apiClient.loans.create(input),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: loanKeys.lists() });
      qc.invalidateQueries({ queryKey: loanKeys.summary() });
    },
  });
}

export function useSimulateLoan(loanId: string) {
  return useMutation({
    mutationFn: (input: Omit<LoanSimulationInput, "loanId">) =>
      apiClient.loans.simulate(loanId, input),
  });
}

export function useCompareLoanScenarios() {
  return useMutation({
    mutationFn: (input: LoanCompareInput) => apiClient.loans.compare(input),
  });
}

export function useRecordLoanPayment(loanId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: RecordLoanPaymentInput) =>
      apiClient.loans.recordPayment(loanId, input),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: loanKeys.schedule(loanId) });
      qc.invalidateQueries({ queryKey: loanKeys.detail(loanId) });
      qc.invalidateQueries({ queryKey: loanKeys.summary() });
    },
  });
}

export function useDeleteLoan() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => apiClient.loans.delete(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: loanKeys.lists() });
      qc.invalidateQueries({ queryKey: loanKeys.summary() });
    },
  });
}
