"use client";
import { useQuery } from "@tanstack/react-query";
import { apiClient } from "@/lib/api-client";

export function useAnalyticsOverview(params?: Record<string, string>) {
  return useQuery({
    queryKey: ["analytics", "overview", params],
    queryFn: () => apiClient<any>("/api/analytics/overview", { params }),
    refetchInterval: 30_000,
  });
}

export function useAnalyticsProducts(params?: Record<string, string>) {
  return useQuery({
    queryKey: ["analytics", "products", params],
    queryFn: () => apiClient<any>("/api/analytics/products", { params }),
    refetchInterval: 30_000,
  });
}

export function useAnalyticsAds(params?: Record<string, string>) {
  return useQuery({
    queryKey: ["analytics", "ads", params],
    queryFn: () => apiClient<any>("/api/analytics/ads", { params }),
    refetchInterval: 30_000,
  });
}
