import { describe, it, expect } from "vitest";
import {
  orderListParamsSchema,
  costInputCreateSchema,
  ROLE_PERMISSIONS,
  USER_ROLES,
} from "../index.js";

describe("orderListParamsSchema", () => {
  it("applies defaults for empty input", () => {
    const result = orderListParamsSchema.parse({});
    expect(result.page).toBe(1);
    expect(result.limit).toBe(25);
    expect(result.sortBy).toBe("placed_at");
    expect(result.sortOrder).toBe("desc");
  });

  it("rejects limit > 100", () => {
    expect(() => orderListParamsSchema.parse({ limit: 200 })).toThrow();
  });

  it("coerces string page to number", () => {
    const result = orderListParamsSchema.parse({ page: "3" });
    expect(result.page).toBe(3);
  });
});

describe("costInputCreateSchema", () => {
  it("validates valid cost input", () => {
    const result = costInputCreateSchema.parse({
      variantId: "550e8400-e29b-41d4-a716-446655440000",
      unitCost: 15.5,
      effectiveDate: "2026-06-20",
    });
    expect(result.shippingCost).toBe(0);
    expect(result.packagingCost).toBe(0);
  });

  it("rejects negative costs", () => {
    expect(() =>
      costInputCreateSchema.parse({
        variantId: "550e8400-e29b-41d4-a716-446655440000",
        unitCost: -5,
        effectiveDate: "2026-06-20",
      })
    ).toThrow();
  });
});

describe("ROLE_PERMISSIONS", () => {
  it("owner has rw on all pages", () => {
    const ownerPerms = ROLE_PERMISSIONS.owner;
    for (const value of Object.values(ownerPerms)) {
      expect(value).toBe("rw");
    }
  });

  it("viewer has no write access anywhere", () => {
    const viewerPerms = ROLE_PERMISSIONS.viewer;
    for (const value of Object.values(viewerPerms)) {
      expect(value === "r" || value === null).toBe(true);
    }
  });

  it("covers all 4 roles", () => {
    expect(Object.keys(ROLE_PERMISSIONS)).toEqual(
      expect.arrayContaining([...USER_ROLES])
    );
  });
});
