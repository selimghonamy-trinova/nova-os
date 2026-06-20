import { describe, it, expect } from "vitest";
import { mapShopifyOrder, mapShopifyLineItems } from "../mappers.js";
import type { ShopifyOrderPayload } from "../types.js";

const SAMPLE_ORDER: ShopifyOrderPayload = {
  id: 123456,
  order_number: 1001,
  name: "#1001",
  financial_status: "paid",
  fulfillment_status: null,
  customer: { first_name: "Ahmed", last_name: "Hassan", email: "ahmed@test.com", phone: "+201234567890" },
  total_price: "500.00",
  subtotal_price: "450.00",
  total_discounts: "50.00",
  total_shipping_price_set: { shop_money: { amount: "50.00" } },
  currency: "EGP",
  created_at: "2026-06-20T10:00:00Z",
  line_items: [
    { id: 1, variant_id: 100, title: "T-Shirt", sku: "TS-001", quantity: 2, price: "200.00", total_discount: "0.00" },
    { id: 2, variant_id: 200, title: "Cap", sku: "CAP-001", quantity: 1, price: "50.00", total_discount: "0.00" },
  ],
};

describe("mapShopifyOrder", () => {
  it("maps order payload to DB insert shape", () => {
    const result = mapShopifyOrder(SAMPLE_ORDER, "org-1");
    expect(result.orgId).toBe("org-1");
    expect(result.shopifyOrderId).toBe("123456");
    expect(result.customerName).toBe("Ahmed Hassan");
    expect(result.totalPrice).toBe("500.00");
    expect(result.currency).toBe("EGP");
  });

  it("handles null customer", () => {
    const order = { ...SAMPLE_ORDER, customer: null };
    const result = mapShopifyOrder(order, "org-1");
    expect(result.customerName).toBeNull();
    expect(result.customerEmail).toBeNull();
  });
});

describe("mapShopifyLineItems", () => {
  it("maps all line items with correct orderId", () => {
    const items = mapShopifyLineItems(SAMPLE_ORDER, "org-1", "order-uuid");
    expect(items).toHaveLength(2);
    expect(items[0].orderId).toBe("order-uuid");
    expect(items[0].title).toBe("T-Shirt");
    expect(items[1].sku).toBe("CAP-001");
  });
});
