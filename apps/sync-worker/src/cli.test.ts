import { describe, expect, it } from "vitest";
import { parseType } from "./cli.js";

describe("parseType", () => {
  it("accepts sync", () => expect(parseType(["node", "cli", "sync"])).toBe("sync"));
  it("accepts nightly", () => expect(parseType(["node", "cli", "nightly"])).toBe("nightly"));
  it("rejects unknown", () => expect(() => parseType(["node", "cli", "wat"])).toThrow());
  it("rejects missing", () => expect(() => parseType(["node", "cli"])).toThrow());
});
