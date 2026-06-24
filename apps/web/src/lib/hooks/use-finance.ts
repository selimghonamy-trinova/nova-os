"use client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiClient } from "@/lib/api-client";

export function usePnl(params?: Record<string, string>) {
  return useQuery({
    queryKey: ["finance", "pnl", params],
    queryFn: () => apiClient<any>("/api/finance/pnl", { params }),
  });
}

export function useCod() {
  return useQuery({
    queryKey: ["finance", "cod"],
    queryFn: () => apiClient<any>("/api/finance/cod"),
    refetchInterval: 30_000,
  });
}

export function useExpenses() {
  return useQuery({
    queryKey: ["finance", "expenses"],
    queryFn: () => apiClient<any>("/api/expenses"),
  });
}

export function useCreateExpense() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: any) =>
      apiClient<any>("/api/expenses", {
        method: "POST",
        body: JSON.stringify(data),
      }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["finance", "expenses"] }),
  });
}

export function useUpdateExpense() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...data }: any) =>
      apiClient<any>(`/api/expenses/${id}`, {
        method: "PUT",
        body: JSON.stringify(data),
      }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["finance", "expenses"] }),
  });
}

export function useDeleteExpense() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) =>
      apiClient<any>(`/api/expenses/${id}`, { method: "DELETE" }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["finance", "expenses"] }),
  });
}

export function useSalaries() {
  return useQuery({
    queryKey: ["finance", "salaries"],
    queryFn: () => apiClient<any>("/api/salaries"),
  });
}

export function useCreateSalary() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: any) =>
      apiClient<any>("/api/salaries", {
        method: "POST",
        body: JSON.stringify(data),
      }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["finance", "salaries"] }),
  });
}

export function useUpdateSalary() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...data }: any) =>
      apiClient<any>(`/api/salaries/${id}`, {
        method: "PATCH",
        body: JSON.stringify(data),
      }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["finance", "salaries"] }),
  });
}

export function useDeleteSalary() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) =>
      apiClient<any>(`/api/salaries/${id}`, { method: "DELETE" }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["finance", "salaries"] }),
  });
}
