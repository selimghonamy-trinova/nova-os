import { describe, it, expect, vi, beforeEach } from "vitest";
import { createHmac } from "node:crypto";

vi.mock("@aws-sdk/client-sqs", () => {
  const mockSend = vi.fn().mockResolvedValue({});
  return {
    SQSClient: class MockSQSClient { send = mockSend; },
    SendMessageCommand: class MockSendMessageCommand { constructor(public input: unknown) {} },
  };
});

describe("shopify webhook handler", () => {
  beforeEach(() => {
    process.env.QUEUE_URL = "https://sqs.test/queue";
    process.env.SHOPIFY_WEBHOOK_SECRET = "test-secret";
  });

  it("rejects missing headers", async () => {
    const { handleShopifyWebhook } = await import("../shopify-handler.js");
    const result = await handleShopifyWebhook({ headers: {}, body: "{}" });
    expect(result.statusCode).toBe(400);
  });

  it("rejects invalid HMAC", async () => {
    const { handleShopifyWebhook } = await import("../shopify-handler.js");
    const result = await handleShopifyWebhook({
      headers: {
        "x-shopify-hmac-sha256": "bad-hmac",
        "x-shopify-topic": "orders/create",
        "x-shopify-shop-domain": "test.myshopify.com",
      },
      body: '{"id":123}',
    });
    expect(result.statusCode).toBe(401);
  });

  it("accepts valid HMAC and returns 200", async () => {
    const { handleShopifyWebhook } = await import("../shopify-handler.js");
    const body = '{"id":123}';
    const hmac = createHmac("sha256", "test-secret").update(body, "utf-8").digest("base64");

    const result = await handleShopifyWebhook({
      headers: {
        "x-shopify-hmac-sha256": hmac,
        "x-shopify-topic": "orders/create",
        "x-shopify-shop-domain": "test.myshopify.com",
      },
      body,
    });
    expect(result.statusCode).toBe(200);
  });
});
