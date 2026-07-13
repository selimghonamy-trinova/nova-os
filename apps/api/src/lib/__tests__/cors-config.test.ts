import { afterEach, describe, expect, it, vi } from "vitest";
import { corsOrigins } from "../cors-config.js";

afterEach(() => vi.unstubAllEnvs());

describe("corsOrigins", () => {
  it("includes localhost by default", () => {
    vi.stubEnv("WEB_ORIGIN", "");
    expect(corsOrigins()).toEqual(["http://localhost:3000"]);
  });

  it("adds WEB_ORIGIN when set", () => {
    vi.stubEnv("WEB_ORIGIN", "https://azalee.vercel.app");
    expect(corsOrigins()).toEqual(["http://localhost:3000", "https://azalee.vercel.app"]);
  });

  it("dedupes when WEB_ORIGIN equals localhost", () => {
    vi.stubEnv("WEB_ORIGIN", "http://localhost:3000");
    expect(corsOrigins()).toEqual(["http://localhost:3000"]);
  });
});
