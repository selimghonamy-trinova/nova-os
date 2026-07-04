import { describe, it, expect, beforeEach, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import React from "react";

const replace = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ replace }) }));

const auth: { isLoading: boolean; isAuthenticated: boolean; status: string | null } = {
  isLoading: false, isAuthenticated: false, status: null,
};
vi.mock("@/lib/hooks/use-auth", () => ({ useAuth: () => auth }));

beforeEach(() => {
  replace.mockClear();
  auth.isLoading = false; auth.isAuthenticated = false; auth.status = null;
});

describe("AuthGuard", () => {
  it("renders children when authenticated and active", async () => {
    auth.isAuthenticated = true; auth.status = "active";
    const { AuthGuard } = await import("./auth-guard");
    render(<AuthGuard><div>app</div></AuthGuard>);
    expect(screen.getByText("app")).toBeInTheDocument();
    expect(replace).not.toHaveBeenCalled();
  });

  it("redirects to /login when not authenticated", async () => {
    auth.isAuthenticated = false;
    const { AuthGuard } = await import("./auth-guard");
    render(<AuthGuard><div>app</div></AuthGuard>);
    await waitFor(() => expect(replace).toHaveBeenCalledWith("/login"));
    expect(screen.queryByText("app")).not.toBeInTheDocument();
  });

  it("redirects to /onboarding when status is onboarding", async () => {
    auth.isAuthenticated = true; auth.status = "onboarding";
    const { AuthGuard } = await import("./auth-guard");
    render(<AuthGuard><div>app</div></AuthGuard>);
    await waitFor(() => expect(replace).toHaveBeenCalledWith("/onboarding"));
  });

  it("shows nothing but does not redirect while loading", async () => {
    auth.isLoading = true;
    const { AuthGuard } = await import("./auth-guard");
    render(<AuthGuard><div>app</div></AuthGuard>);
    expect(replace).not.toHaveBeenCalled();
    expect(screen.queryByText("app")).not.toBeInTheDocument();
  });

  it("shows an inactive-account message when authenticated but status is inactive", async () => {
    auth.isAuthenticated = true; auth.status = "inactive";
    const { AuthGuard } = await import("./auth-guard");
    render(<AuthGuard><div>app</div></AuthGuard>);
    expect(screen.getByText("Your account is inactive")).toBeInTheDocument();
    expect(screen.queryByText("app")).not.toBeInTheDocument();
    expect(replace).not.toHaveBeenCalled();
  });
});
