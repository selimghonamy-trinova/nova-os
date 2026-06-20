import type { APIGatewayProxyEventV2, APIGatewayProxyResultV2 } from "aws-lambda";
import { handleShopifyWebhook } from "./shopify-handler.js";

export async function handler(event: APIGatewayProxyEventV2): Promise<APIGatewayProxyResultV2> {
  const path = event.rawPath;

  if (path.startsWith("/webhooks/shopify")) {
    return handleShopifyWebhook({
      headers: event.headers as Record<string, string>,
      body: event.body || "",
    });
  }

  return { statusCode: 404, body: JSON.stringify({ error: "Unknown webhook endpoint" }) };
}
