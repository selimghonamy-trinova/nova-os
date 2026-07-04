import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import React from "react";

const startShopify = vi.fn();
vi.mock("@/lib/hooks/use-onboarding", () => ({ startShopify: (...a: unknown[]) => startShopify(...a) }));

import { ShopifyCard } from "./shopify-card";

beforeEach(() => vi.clearAllMocks());

describe("ShopifyCard", () => {
  it("shows the connected domain when connected", () => {
    render(<ShopifyCard status={{ connected: true, shopDomain: "azalee.myshopify.com" }} />);
    expect(screen.getByText("azalee.myshopify.com")).toBeInTheDocument();
  });

  it("connects with the entered domain", async () => {
    render(<ShopifyCard status={{ connected: false, shopDomain: null }} />);
    await userEvent.type(screen.getByLabelText(/store domain/i), "demo.myshopify.com");
    await userEvent.click(screen.getByRole("button", { name: /connect/i }));
    expect(startShopify).toHaveBeenCalledWith("demo.myshopify.com");
  });
});
