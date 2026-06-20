import { verifyWebhook } from "@nova-os/shopify";
import { SQSClient, SendMessageCommand } from "@aws-sdk/client-sqs";

const sqs = new SQSClient({});
const QUEUE_URL = process.env.QUEUE_URL!;

interface WebhookEvent {
  headers: Record<string, string>;
  body: string;
}

export async function handleShopifyWebhook(event: WebhookEvent): Promise<{ statusCode: number; body: string }> {
  const hmac = event.headers["x-shopify-hmac-sha256"] || event.headers["X-Shopify-Hmac-Sha256"];
  const topic = event.headers["x-shopify-topic"] || event.headers["X-Shopify-Topic"];
  const shop = event.headers["x-shopify-shop-domain"] || event.headers["X-Shopify-Shop-Domain"];

  if (!hmac || !topic || !shop) {
    return { statusCode: 400, body: JSON.stringify({ error: "Missing required Shopify headers" }) };
  }

  // Note: In production, look up the secret per shop domain from Secrets Manager.
  // For now, use env var. This will be refactored when multi-tenant onboarding is built.
  const secret = process.env.SHOPIFY_WEBHOOK_SECRET!;

  if (!verifyWebhook(event.body, hmac, secret)) {
    return { statusCode: 401, body: JSON.stringify({ error: "Invalid HMAC" }) };
  }

  await sqs.send(
    new SendMessageCommand({
      QueueUrl: QUEUE_URL,
      MessageBody: JSON.stringify({ topic, shop, payload: event.body }),
      MessageAttributes: {
        topic: { DataType: "String", StringValue: topic },
        shop: { DataType: "String", StringValue: shop },
      },
    })
  );

  return { statusCode: 200, body: JSON.stringify({ ok: true }) };
}
