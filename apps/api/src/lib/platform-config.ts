import { getPlatformSecretJson } from "./secrets.js";

const isDev = () => !process.env.AWS_LAMBDA_FUNCTION_NAME;

// Memoize prod secret fetches (dev reads env each call — cheap).
let shopifyAppSecret: Promise<{ clientId: string; clientSecret: string }> | null = null;
let metaAppSecret: Promise<{ appId: string; appSecret: string }> | null = null;
let stateKeySecret: Promise<{ key: string }> | null = null;

export async function getOAuthStateKey(): Promise<string> {
  if (isDev()) return process.env.OAUTH_STATE_KEY!;
  stateKeySecret ??= getPlatformSecretJson<{ key: string }>("oauth-state-key");
  return (await stateKeySecret).key;
}

export async function getShopifyAppConfig(): Promise<{ clientId: string; clientSecret: string; redirectUrl: string }> {
  const redirectUrl = process.env.SHOPIFY_REDIRECT_URL!;
  if (isDev()) {
    return { clientId: process.env.SHOPIFY_CLIENT_ID!, clientSecret: process.env.SHOPIFY_CLIENT_SECRET!, redirectUrl };
  }
  shopifyAppSecret ??= getPlatformSecretJson<{ clientId: string; clientSecret: string }>("shopify-app");
  const { clientId, clientSecret } = await shopifyAppSecret;
  return { clientId, clientSecret, redirectUrl };
}

export async function getMetaAppConfig(): Promise<{ appId: string; appSecret: string; redirectUrl: string }> {
  const redirectUrl = process.env.META_REDIRECT_URL!;
  if (isDev()) {
    return { appId: process.env.META_APP_ID!, appSecret: process.env.META_APP_SECRET!, redirectUrl };
  }
  metaAppSecret ??= getPlatformSecretJson<{ appId: string; appSecret: string }>("meta-app");
  const { appId, appSecret } = await metaAppSecret;
  return { appId, appSecret, redirectUrl };
}
