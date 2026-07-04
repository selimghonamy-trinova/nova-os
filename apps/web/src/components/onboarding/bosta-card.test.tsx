import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import React from "react";

const mutateAsync = vi.fn();
vi.mock("@/lib/hooks/use-onboarding", () => ({
  useConnectBosta: () => ({ mutateAsync, isPending: false }),
}));

import { BostaCard } from "./bosta-card";

beforeEach(() => vi.clearAllMocks());

describe("BostaCard", () => {
  it("shows an inline error when the key is rejected", async () => {
    mutateAsync.mockRejectedValueOnce(new Error("invalid_key"));
    render(<BostaCard status={{ connected: false }} />);
    await userEvent.type(screen.getByLabelText(/api key/i), "bad-key");
    await userEvent.click(screen.getByRole("button", { name: /connect/i }));
    expect(await screen.findByText(/rejected this api key/i)).toBeInTheDocument();
  });

  it("submits the key on connect", async () => {
    mutateAsync.mockResolvedValueOnce({ ok: true });
    render(<BostaCard status={{ connected: false }} />);
    await userEvent.type(screen.getByLabelText(/api key/i), "good-key");
    await userEvent.click(screen.getByRole("button", { name: /connect/i }));
    expect(mutateAsync).toHaveBeenCalledWith("good-key");
  });
});
