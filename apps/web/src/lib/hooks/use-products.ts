"use client";
import { useQuery } from "@tanstack/react-query";
import { apiClient } from "@/lib/api-client";

export function useProducts(params?: Record<string, string>) {
  return useQuery({
    queryKey: ["products", params],
    queryFn: () => apiClient<any>("/api/inventory/products", { params }),
    refetchInterval: 30_000,
  });
}

export function useProduct(id: string) {
  return useQuery({
    queryKey: ["products", id],
    queryFn: () => apiClient<any>(`/api/inventory/products/${id}`),
    enabled: !!id,
  });
}
