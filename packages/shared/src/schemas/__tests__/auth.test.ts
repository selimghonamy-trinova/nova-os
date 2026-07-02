import { describe, it, expect } from "vitest";
import { signupSchema, confirmSignupSchema } from "../auth.js";

describe("signupSchema", () => {
  it("accepts a valid payload", () => {
    const r = signupSchema.safeParse({
      firstName: "Ada", lastName: "Lovelace", company: "Azalee",
      email: "owner@azalee.com", password: "Str0ng!pass",
    });
    expect(r.success).toBe(true);
  });

  it("rejects a short password and a bad email", () => {
    expect(signupSchema.safeParse({ firstName: "A", lastName: "B", company: "C", email: "nope", password: "x" }).success).toBe(false);
  });

  it("rejects blank names/company", () => {
    expect(signupSchema.safeParse({ firstName: "", lastName: "B", company: "C", email: "a@b.com", password: "Str0ng!pass" }).success).toBe(false);
  });
});

describe("confirmSignupSchema", () => {
  it("accepts a 6-digit code with email", () => {
    expect(confirmSignupSchema.safeParse({ email: "a@b.com", code: "123456" }).success).toBe(true);
  });
  it("rejects a non-6-digit code", () => {
    expect(confirmSignupSchema.safeParse({ email: "a@b.com", code: "12" }).success).toBe(false);
  });
});
