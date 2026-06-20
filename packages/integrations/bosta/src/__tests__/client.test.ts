import { describe, it, expect } from "vitest";
import { BostaClient } from "../client.js";

describe("BostaClient", () => {
  it("instantiates with API key", () => {
    const client = new BostaClient("test-key");
    expect(client).toBeDefined();
  });
});
