import { describe, it, expect, afterEach, vi } from "vitest";
import { cognitoConfig, isCognitoConfigured } from "./config";

// config.ts reads process.env.NEXT_PUBLIC_* (Next inlines these; in tests we stub).
afterEach(() => vi.unstubAllEnvs());

describe("cognito config gate", () => {
  it("returns null and false when pool env is absent", () => {
    vi.stubEnv("NEXT_PUBLIC_COGNITO_USER_POOL_ID", "");
    vi.stubEnv("NEXT_PUBLIC_COGNITO_CLIENT_ID", "");
    expect(cognitoConfig()).toBeNull();
    expect(isCognitoConfigured()).toBe(false);
  });

  it("returns config and true when pool + client are set", () => {
    vi.stubEnv("NEXT_PUBLIC_COGNITO_USER_POOL_ID", "me-south-1_abc");
    vi.stubEnv("NEXT_PUBLIC_COGNITO_CLIENT_ID", "clientid123");
    vi.stubEnv("NEXT_PUBLIC_COGNITO_REGION", "me-south-1");
    expect(cognitoConfig()).toEqual({
      userPoolId: "me-south-1_abc",
      clientId: "clientid123",
      region: "me-south-1",
    });
    expect(isCognitoConfigured()).toBe(true);
  });

  it("is not configured if only one of pool/client is set", () => {
    vi.stubEnv("NEXT_PUBLIC_COGNITO_USER_POOL_ID", "me-south-1_abc");
    vi.stubEnv("NEXT_PUBLIC_COGNITO_CLIENT_ID", "");
    expect(isCognitoConfigured()).toBe(false);
  });
});
