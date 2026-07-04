import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import React from "react";

const replace = vi.fn();
let searchParams = new URLSearchParams("");
vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace }),
  useSearchParams: () => searchParams,
}));

const mockToast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));
vi.mock("sonner", () => ({ toast: mockToast }));

let authStatus: string | null = "onboarding";
vi.mock("@/lib/hooks/use-auth", () => ({ useAuth: () => ({ status: authStatus }) }));

let statusData: unknown = { shopify: { connected: false, shopDomain: null }, meta: { connected: false, adAccountSelected: false, adAccountId: null }, bosta: { connected: false }, canComplete: false };
const completeMutate = vi.fn();
vi.mock("@/lib/hooks/use-onboarding", () => ({
  useOnboardingStatus: () => ({ data: statusData, isLoading: false, isError: false }),
  useCompleteOnboarding: () => ({ mutate: completeMutate, isPending: false }),
}));

vi.mock("@/components/onboarding/shopify-card", () => ({ ShopifyCard: () => <div>shopify-card</div> }));
vi.mock("@/components/onboarding/meta-card", () => ({ MetaCard: () => <div>meta-card</div> }));
vi.mock("@/components/onboarding/bosta-card", () => ({ BostaCard: () => <div>bosta-card</div> }));

import OnboardingPage from "./page";

beforeEach(() => {
  vi.clearAllMocks();
  searchParams = new URLSearchParams("");
  authStatus = "onboarding";
  statusData = { shopify: { connected: false, shopDomain: null }, meta: { connected: false, adAccountSelected: false, adAccountId: null }, bosta: { connected: false }, canComplete: false };
  window.history.replaceState = vi.fn();
});

describe("OnboardingPage", () => {
  it("renders the three cards and a disabled Finish until canComplete", () => {
    render(<OnboardingPage />);
    expect(screen.getByText("shopify-card")).toBeInTheDocument();
    expect(screen.getByText("meta-card")).toBeInTheDocument();
    expect(screen.getByText("bosta-card")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /finish/i })).toBeDisabled();
  });

  it("enables Finish and completes when canComplete", async () => {
    statusData = { shopify: { connected: true, shopDomain: "d" }, meta: { connected: true, adAccountSelected: true, adAccountId: "1" }, bosta: { connected: true }, canComplete: true };
    render(<OnboardingPage />);
    await userEvent.click(screen.getByRole("button", { name: /finish/i }));
    expect(completeMutate).toHaveBeenCalled();
  });

  it("toasts success and cleans the URL on ?shopify=connected", () => {
    searchParams = new URLSearchParams("shopify=connected");
    render(<OnboardingPage />);
    expect(mockToast.success).toHaveBeenCalled();
    expect(window.history.replaceState).toHaveBeenCalledWith(null, "", "/onboarding");
  });

  it("toasts the conflict message on ?shopify=error&reason=conflict", () => {
    searchParams = new URLSearchParams("shopify=error&reason=conflict");
    render(<OnboardingPage />);
    expect(mockToast.error).toHaveBeenCalledWith(expect.stringMatching(/already connected/i));
  });

  it("redirects an already-active org to /home", () => {
    authStatus = "active";
    render(<OnboardingPage />);
    expect(replace).toHaveBeenCalledWith("/home");
  });
});
