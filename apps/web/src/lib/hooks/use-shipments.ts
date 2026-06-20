"use client";
import { useQuery } from "@tanstack/react-query";
import { apiClient } from "@/lib/api-client";

export function useShipments(params?: Record<string, string>) {
  return useQuery({
    queryKey: ["shipments", params],
    queryFn: () => apiClient<any>("/api/shipping", { params }),
    refetchInterval: 30_000,
  });
}
