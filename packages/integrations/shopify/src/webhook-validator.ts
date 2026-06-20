import { createHmac, timingSafeEqual } from "node:crypto";

export function verifyWebhook(
  body: string,
  hmacHeader: string,
  secret: string
): boolean {
  const computed = createHmac("sha256", secret)
    .update(body, "utf-8")
    .digest("base64");

  const a = Buffer.from(computed);
  const b = Buffer.from(hmacHeader);

  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}
