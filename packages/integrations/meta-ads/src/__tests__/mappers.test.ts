import { describe, it, expect } from "vitest";
import { mapMetaInsight } from "../mappers.js";
import type { MetaInsightPayload } from "../types.js";

describe("mapMetaInsight", () => {
  it("extracts purchases from actions array", () => {
    const raw: MetaInsightPayload = {
      campaign_id: "camp-1",
      date_start: "2026-06-20",
      impressions: "10000",
      clicks: "500",
      spend: "100.00",
      cpc: "0.20",
      cpm: "10.00",
      ctr: "5.00",
      actions: [
        { action_type: "purchase", value: "25" },
        { action_type: "link_click", value: "500" },
      ],
      action_values: [
        { action_type: "purchase", value: "2500.00" },
      ],
    };

    const result = mapMetaInsight(raw, "org-1", "db-camp-uuid");
    expect(result.purchases).toBe(25);
    expect(result.purchaseValue).toBe("2500.00");
    expect(result.roas).toBe(String(2500 / 100));
    expect(result.campaignId).toBe("db-camp-uuid");
  });

  it("handles missing actions gracefully", () => {
    const raw: MetaInsightPayload = {
      campaign_id: "camp-1",
      date_start: "2026-06-20",
      impressions: "0",
      clicks: "0",
      spend: "0",
      cpc: "0",
      cpm: "0",
      ctr: "0",
    };

    const result = mapMetaInsight(raw, "org-1", "db-camp-uuid");
    expect(result.purchases).toBe(0);
    expect(result.roas).toBeNull();
  });
});
