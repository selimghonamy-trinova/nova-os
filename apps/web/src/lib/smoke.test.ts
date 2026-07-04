import { describe, it, expect } from "vitest";

describe("web test harness", () => {
  it("runs vitest in jsdom", () => {
    expect(typeof window).toBe("object");
    expect(document.createElement("div")).toBeTruthy();
  });
});
