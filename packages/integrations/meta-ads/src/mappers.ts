import type { MetaCampaignPayload, MetaInsightPayload } from "./types.js";

export function mapMetaCampaign(raw: MetaCampaignPayload, orgId: string) {
  return {
    orgId,
    metaCampaignId: raw.id,
    name: raw.name,
    status: raw.status,
    objective: raw.objective,
  };
}

export function mapMetaInsight(
  raw: MetaInsightPayload,
  orgId: string,
  campaignDbId: string
) {
  const purchases = raw.actions?.find((a) => a.action_type === "purchase")?.value ?? "0";
  const purchaseValue = raw.action_values?.find((a) => a.action_type === "purchase")?.value ?? "0";
  const spend = Number(raw.spend);
  const pv = Number(purchaseValue);

  return {
    orgId,
    campaignId: campaignDbId,
    date: raw.date_start,
    impressions: Number(raw.impressions),
    clicks: Number(raw.clicks),
    spend: raw.spend,
    cpc: raw.cpc,
    cpm: raw.cpm,
    ctr: raw.ctr,
    purchases: Number(purchases),
    purchaseValue: purchaseValue,
    roas: spend > 0 ? String(pv / spend) : null,
  };
}
