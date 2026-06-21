"use client";
import { useQuery } from "@tanstack/react-query";
import { apiClient } from "@/lib/api-client";

export function useOrg() {
  return useQuery({
    queryKey: ["settings", "org"],
    queryFn: () => apiClient<any>("/api/settings/org"),
  });
}

export function useUsers() {
  return useQuery({
    queryKey: ["settings", "users"],
    queryFn: () => apiClient<any>("/api/settings/users"),
  });
}

export function useSyncLogs(params?: Record<string, string>) {
  return useQuery({
    queryKey: ["settings", "sync-logs", params],
    queryFn: () => apiClient<any>("/api/sync-logs", { params }),
    refetchInterval: 15_000,
  });
}
