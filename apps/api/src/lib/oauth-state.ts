import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";

interface StatePayload {
  orgId: string;
  nonce: string;
  iat: number;
}

function sign(payloadB64: string, key: string): string {
  return createHmac("sha256", key).update(payloadB64).digest("base64url");
}

/** Signed, time-boxed CSRF state binding a callback to the initiating org. */
export function signState(orgId: string, key: string): string {
  const payload: StatePayload = { orgId, nonce: randomBytes(16).toString("hex"), iat: Date.now() };
  const payloadB64 = Buffer.from(JSON.stringify(payload)).toString("base64url");
  return `${payloadB64}.${sign(payloadB64, key)}`;
}

/** Verify signature + freshness; returns the trusted orgId or throws. */
export function verifyState(state: string, key: string, maxAgeMs = 600_000): { orgId: string } {
  const [payloadB64, sig] = state.split(".");
  if (!payloadB64 || !sig) throw new Error("malformed state");

  const expected = sign(payloadB64, key);
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) throw new Error("invalid state signature");

  let payload: StatePayload;
  try {
    payload = JSON.parse(Buffer.from(payloadB64, "base64url").toString("utf-8"));
  } catch {
    throw new Error("malformed state payload");
  }
  if (Date.now() - payload.iat > maxAgeMs) throw new Error("state expired");
  return { orgId: payload.orgId };
}
