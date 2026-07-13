import { afterEach, describe, expect, it, vi } from "vitest";
import { isProd } from "../runtime.js";

afterEach(() => vi.unstubAllEnvs());

describe("isProd", () => {
  it("is true when APP_ENV=production", () => {
    vi.stubEnv("APP_ENV", "production");
    expect(isProd()).toBe(true);
  });

  it("is false when APP_ENV=development", () => {
    vi.stubEnv("APP_ENV", "development");
    expect(isProd()).toBe(false);
  });

  it("falls back to Lambda detection when APP_ENV is unset", () => {
    vi.stubEnv("APP_ENV", "");
    vi.stubEnv("AWS_LAMBDA_FUNCTION_NAME", "nova-os-api");
    expect(isProd()).toBe(true);
  });

  it("is false locally when neither is set", () => {
    vi.stubEnv("APP_ENV", "");
    vi.stubEnv("AWS_LAMBDA_FUNCTION_NAME", "");
    expect(isProd()).toBe(false);
  });
});
