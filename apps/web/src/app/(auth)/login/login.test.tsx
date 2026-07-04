import { describe, it, expect, beforeEach, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import React from "react";

const push = vi.fn();
const replace = vi.fn();
const get = vi.fn(() => "");
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push, replace }),
  useSearchParams: () => ({ get }),
}));

const login = vi.fn();
vi.mock("@/lib/hooks/use-auth", () => ({ useAuth: () => ({ login }) }));

beforeEach(() => { push.mockClear(); replace.mockClear(); login.mockReset(); });

describe("LoginPage", () => {
  it("signs in and navigates home on success", async () => {
    login.mockResolvedValueOnce(undefined);
    const { default: LoginPage } = await import("./page");
    render(<LoginPage />);
    await userEvent.type(screen.getByLabelText(/email/i), "o@x.com");
    await userEvent.type(screen.getByLabelText(/password/i), "pw");
    await userEvent.click(screen.getByRole("button", { name: /sign in/i }));
    await waitFor(() => expect(login).toHaveBeenCalledWith("o@x.com", "pw"));
    expect(replace).toHaveBeenCalledWith("/home");
  });

  it("shows an inline error on wrong credentials", async () => {
    login.mockRejectedValueOnce(Object.assign(new Error("Incorrect"), { code: "NotAuthorizedException" }));
    const { default: LoginPage } = await import("./page");
    render(<LoginPage />);
    await userEvent.type(screen.getByLabelText(/email/i), "o@x.com");
    await userEvent.type(screen.getByLabelText(/password/i), "bad");
    await userEvent.click(screen.getByRole("button", { name: /sign in/i }));
    expect(await screen.findByText(/incorrect email or password/i)).toBeInTheDocument();
  });

  it("redirects unconfirmed users to verify", async () => {
    login.mockRejectedValueOnce(Object.assign(new Error("nope"), { code: "UserNotConfirmedException" }));
    const { default: LoginPage } = await import("./page");
    render(<LoginPage />);
    await userEvent.type(screen.getByLabelText(/email/i), "o@x.com");
    await userEvent.type(screen.getByLabelText(/password/i), "pw");
    await userEvent.click(screen.getByRole("button", { name: /sign in/i }));
    await waitFor(() => expect(push).toHaveBeenCalledWith("/verify?email=o%40x.com"));
  });
});
