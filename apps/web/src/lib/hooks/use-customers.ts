"use client";
import { useQuery } from "@tanstack/react-query";
import { apiClient } from "@/lib/api-client";

export function useCustomers(params?: Record<string, string>) {
  return useQuery({
    queryKey: ["customers", params],
    queryFn: () => apiClient<any>("/api/customers", { params }),
    refetchInterval: 60_000,
  });
}

export function useCustomer(email: string) {
  return useQuery({
    queryKey: ["customers", email],
    queryFn: () => apiClient<any>(`/api/customers/${encodeURIComponent(email)}`),
    enabled: !!email,
  });
}
