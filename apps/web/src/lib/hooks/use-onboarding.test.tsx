import { describe, it, expect, beforeEach, vi } from "vitest";
import { renderHook, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";
import React from "react";

const apiClient = vi.fn();
vi.mock("@/lib/api-client", () => ({ apiClient: (...a: unknown[]) => apiClient(...a) }));
const replace = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ replace }) }));

function wrapper({ children }: { children: ReactNode }) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return <QueryClientProvider client={qc}>{children}</QueryClientProvider>;
}

beforeEach(() => {
  vi.clearAllMocks();
  Object.defineProperty(window, "location", { writable: true, value: { href: "" } });
});

describe("use-onboarding", () => {
  it("startShopify fetches the authorize URL and navigates to it", async () => {
    apiClient.mockResolvedValueOnce({ authorizeUrl: "https://shopify/authorize" });
    const { startShopify } = await import("./use-onboarding");
    await startShopify("demo.myshopify.com");
    expect(apiClient).toHaveBeenCalledWith("/api/integrations/shopify/install", { params: { shop: "demo.myshopify.com" } });
    expect(window.location.href).toBe("https://shopify/authorize");
  });

  it("useCompleteOnboarding PATCHes complete, invalidates me, and routes home", async () => {
    apiClient.mockResolvedValueOnce({ status: "active" });
    const { useCompleteOnboarding } = await import("./use-onboarding");
    const { result } = renderHook(() => useCompleteOnboarding(), { wrapper });
    await result.current.mutateAsync();
    await waitFor(() => expect(replace).toHaveBeenCalledWith("/home"));
    expect(apiClient).toHaveBeenCalledWith("/api/onboarding/complete", { method: "PATCH" });
  });
});
