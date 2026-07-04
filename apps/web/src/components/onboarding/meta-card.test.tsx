import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import React from "react";

const startMeta = vi.fn();
const mutate = vi.fn();
let adAccounts: { data?: { accounts: { id: string; name: string }[] }; isLoading: boolean } = { data: { accounts: [] }, isLoading: false };
vi.mock("@/lib/hooks/use-onboarding", () => ({
  startMeta: (...a: unknown[]) => startMeta(...a),
  useMetaAdAccounts: () => adAccounts,
  useSelectAdAccount: () => ({ mutate, isPending: false }),
}));

import { MetaCard } from "./meta-card";

beforeEach(() => {
  vi.clearAllMocks();
  adAccounts = { data: { accounts: [] }, isLoading: false };
});

describe("MetaCard", () => {
  it("connects when not yet connected", async () => {
    render(<MetaCard status={{ connected: false, adAccountSelected: false, adAccountId: null }} />);
    await userEvent.click(screen.getByRole("button", { name: /connect with meta/i }));
    expect(startMeta).toHaveBeenCalled();
  });

  it("shows the ad-account picker when connected without a selection", () => {
    adAccounts = { data: { accounts: [{ id: "111", name: "Brand A" }] }, isLoading: false };
    render(<MetaCard status={{ connected: true, adAccountSelected: false, adAccountId: null }} />);
    expect(screen.getByText(/choose an ad account/i)).toBeInTheDocument();
    // Save is disabled until a selection is made.
    expect(screen.getByRole("button", { name: /save/i })).toBeDisabled();
  });

  it("shows the chosen account when selected", () => {
    render(<MetaCard status={{ connected: true, adAccountSelected: true, adAccountId: "111" }} />);
    expect(screen.getByText("111")).toBeInTheDocument();
  });
});
