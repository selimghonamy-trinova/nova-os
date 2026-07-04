"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { apiClient } from "@/lib/api-client";

export interface OnboardingStatus {
  shopify: { connected: boolean; shopDomain: string | null };
  meta: { connected: boolean; adAccountSelected: boolean; adAccountId: string | null };
  bosta: { connected: boolean };
  canComplete: boolean;
}

export interface AdAccount {
  id: string;
  name: string;
}

export function useOnboardingStatus() {
  return useQuery({
    queryKey: ["onboarding", "status"],
    queryFn: () => apiClient<OnboardingStatus>("/api/onboarding/status"),
    retry: false,
  });
}

export async function startShopify(shop: string): Promise<void> {
  const { authorizeUrl } = await apiClient<{ authorizeUrl: string }>("/api/integrations/shopify/install", { params: { shop } });
  window.location.href = authorizeUrl;
}

export async function startMeta(): Promise<void> {
  const { authorizeUrl } = await apiClient<{ authorizeUrl: string }>("/api/integrations/meta/connect");
  window.location.href = authorizeUrl;
}

export function useMetaAdAccounts(enabled: boolean) {
  return useQuery({
    queryKey: ["onboarding", "ad-accounts"],
    queryFn: () => apiClient<{ accounts: AdAccount[] }>("/api/integrations/meta/ad-accounts"),
    enabled,
    retry: false,
  });
}

export function useSelectAdAccount() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (adAccountId: string) =>
      apiClient("/api/integrations/meta/ad-account", { method: "POST", body: JSON.stringify({ adAccountId }) }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["onboarding", "status"] }),
  });
}

export function useConnectBosta() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (apiKey: string) =>
      apiClient("/api/integrations/bosta", { method: "POST", body: JSON.stringify({ apiKey }) }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["onboarding", "status"] }),
  });
}

export function useCompleteOnboarding() {
  const qc = useQueryClient();
  const router = useRouter();
  return useMutation({
    mutationFn: () => apiClient<{ status: string }>("/api/onboarding/complete", { method: "PATCH" }),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ["me"] });
      router.replace("/home");
    },
    onError: () => {
      toast.error("Couldn't finish setup. Please make sure all three are connected and try again.");
    },
  });
}
