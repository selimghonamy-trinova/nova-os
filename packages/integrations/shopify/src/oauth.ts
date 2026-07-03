import { createHmac, timingSafeEqual } from "node:crypto";

const DEFAULT_API_VERSION = "2024-10";

export function buildInstallUrl(o: {
  shop: string;
  clientId: string;
  scopes: string[];
  redirectUri: string;
  state: string;
}): string {
  const p = new URLSearchParams({
    client_id: o.clientId,
    scope: o.scopes.join(","),
    redirect_uri: o.redirectUri,
    state: o.state,
  });
  return `https://${o.shop}/admin/oauth/authorize?${p.toString()}`;
}

/** Verify Shopify's HMAC over the callback query (all params except `hmac`, sorted, `k=v&…`, hex). */
export function verifyOAuthHmac(query: Record<string, string>, clientSecret: string): boolean {
  const { hmac, ...rest } = query;
  if (!hmac) return false;
  const message = Object.keys(rest).sort().map((k) => `${k}=${rest[k]}`).join("&");
  const digest = createHmac("sha256", clientSecret).update(message).digest("hex");
  const a = Buffer.from(digest);
  const b = Buffer.from(hmac);
  return a.length === b.length && timingSafeEqual(a, b);
}

export async function exchangeCode(o: {
  shop: string;
  clientId: string;
  clientSecret: string;
  code: string;
}): Promise<{ accessToken: string; scope: string }> {
  const res = await fetch(`https://${o.shop}/admin/oauth/access_token`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ client_id: o.clientId, client_secret: o.clientSecret, code: o.code }),
  });
  if (!res.ok) throw new Error(`Shopify token exchange ${res.status}: ${await res.text()}`);
  const data = (await res.json()) as { access_token: string; scope: string };
  return { accessToken: data.access_token, scope: data.scope };
}

export async function registerWebhook(o: {
  shop: string;
  accessToken: string;
  topic: string;
  address: string;
  apiVersion?: string;
}): Promise<void> {
  const version = o.apiVersion ?? DEFAULT_API_VERSION;
  const res = await fetch(`https://${o.shop}/admin/api/${version}/webhooks.json`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-Shopify-Access-Token": o.accessToken },
    body: JSON.stringify({ webhook: { topic: o.topic, address: o.address, format: "json" } }),
  });
  if (!res.ok) throw new Error(`Shopify webhook register ${res.status}: ${await res.text()}`);
}
