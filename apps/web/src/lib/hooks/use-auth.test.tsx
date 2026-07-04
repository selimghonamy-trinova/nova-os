import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { renderHook, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";
import React from "react";

let configured = false;
vi.mock("@/lib/auth/config", () => ({ isCognitoConfigured: () => configured }));

const getIdToken = vi.fn<() => string | null>(() => null);
vi.mock("@/lib/auth/cognito", () => ({
  getIdToken: () => getIdToken(),
  signIn: vi.fn(),
  confirmSignUp: vi.fn(),
  resendCode: vi.fn(),
  signOutClient: vi.fn(),
}));

const apiClient = vi.fn();
vi.mock("@/lib/api-client", () => ({ apiClient: (...a: unknown[]) => apiClient(...a) }));

function wrapper({ children }: { children: ReactNode }) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return <QueryClientProvider client={qc}>{children}</QueryClientProvider>;
}

beforeEach(() => {
  configured = false;
  getIdToken.mockReturnValue(null);
  vi.clearAllMocks();
});
afterEach(() => vi.unstubAllEnvs());

describe("useAuth", () => {
  it("mock mode returns the hardcoded active owner", async () => {
    const { useAuth } = await import("./use-auth");
    const { result } = renderHook(() => useAuth(), { wrapper });
    expect(result.current.isAuthenticated).toBe(true);
    expect(result.current.user?.role).toBe("owner");
    expect(result.current.status).toBe("active");
  });

  it("real mode with a token loads /api/me and derives the user + status", async () => {
    configured = true;
    getIdToken.mockReturnValue("id.token");
    apiClient.mockResolvedValueOnce({
      user: { firstName: "Sara", lastName: "N", email: "s@x.com", role: "owner" },
      org: { id: "org-1", name: "Azalee", status: "onboarding" },
      integrations: { shopify: true, meta: false, bosta: false },
    });
    const { useAuth } = await import("./use-auth");
    const { result } = renderHook(() => useAuth(), { wrapper });
    await waitFor(() => expect(result.current.isAuthenticated).toBe(true));
    expect(result.current.user?.name).toBe("Sara N");
    expect(result.current.user?.orgId).toBe("org-1");
    expect(result.current.status).toBe("onboarding");
    expect(result.current.integrations?.shopify).toBe(true);
  });

  it("real mode with no token is unauthenticated and does not call /api/me", async () => {
    configured = true;
    getIdToken.mockReturnValue(null);
    const { useAuth } = await import("./use-auth");
    const { result } = renderHook(() => useAuth(), { wrapper });
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.isAuthenticated).toBe(false);
    expect(result.current.user).toBeNull();
    expect(apiClient).not.toHaveBeenCalled();
  });
});
