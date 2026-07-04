import { describe, it, expect, beforeEach, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import React from "react";

const push = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));

const apiClient = vi.fn();
vi.mock("@/lib/api-client", () => ({ apiClient: (...a: unknown[]) => apiClient(...a) }));
vi.mock("sonner", () => ({ toast: { error: vi.fn(), success: vi.fn() } }));

beforeEach(() => { push.mockClear(); apiClient.mockReset(); });

describe("SignupPage", () => {
  it("shows a validation error for a short password and does not call the API", async () => {
    const { default: SignupPage } = await import("./page");
    render(<SignupPage />);
    await userEvent.type(screen.getByLabelText(/first name/i), "Sara");
    await userEvent.type(screen.getByLabelText(/last name/i), "N");
    await userEvent.type(screen.getByLabelText(/company/i), "Azalee");
    await userEvent.type(screen.getByLabelText(/email/i), "s@x.com");
    await userEvent.type(screen.getByLabelText(/^password/i), "short");
    await userEvent.type(screen.getByLabelText(/confirm/i), "short");
    await userEvent.click(screen.getByRole("button", { name: /create account/i }));
    expect(apiClient).not.toHaveBeenCalled();
    expect(await screen.findByText(/at least 8/i)).toBeInTheDocument();
  });

  it("submits valid input and navigates to verify", async () => {
    apiClient.mockResolvedValueOnce({ ok: true });
    const { default: SignupPage } = await import("./page");
    render(<SignupPage />);
    await userEvent.type(screen.getByLabelText(/first name/i), "Sara");
    await userEvent.type(screen.getByLabelText(/last name/i), "N");
    await userEvent.type(screen.getByLabelText(/company/i), "Azalee");
    await userEvent.type(screen.getByLabelText(/email/i), "s@x.com");
    await userEvent.type(screen.getByLabelText(/^password/i), "Sup3r!secret");
    await userEvent.type(screen.getByLabelText(/confirm/i), "Sup3r!secret");
    await userEvent.click(screen.getByRole("button", { name: /create account/i }));
    await waitFor(() =>
      expect(apiClient).toHaveBeenCalledWith("/api/signup", expect.objectContaining({ method: "POST" })),
    );
    expect(push).toHaveBeenCalledWith("/verify?email=s%40x.com");
  });
});
