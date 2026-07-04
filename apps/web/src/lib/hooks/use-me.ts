"use client";

import { useQuery } from "@tanstack/react-query";
import { apiClient } from "@/lib/api-client";
import { getIdToken } from "@/lib/auth/cognito";

export type OrgStatus = "onboarding" | "active" | "inactive";

export interface Me {
  user: { firstName: string; lastName: string; email: string; role: string };
  org: { id: string; name: string; status: OrgStatus };
  integrations: { shopify: boolean; meta: boolean; bosta: boolean };
}

export function useMe() {
  return useQuery({
    queryKey: ["me"],
    queryFn: () => apiClient<Me>("/api/me"),
    enabled: typeof window !== "undefined" && !!getIdToken(),
    staleTime: 60_000,
    retry: false,
  });
}
