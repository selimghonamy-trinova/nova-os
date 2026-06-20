import { MetaAdsClient, mapMetaCampaign, mapMetaInsight } from "@nova-os/meta-ads";
import { adCampaigns, adInsights, syncLog, organizations } from "@nova-os/db";
import type { Database } from "@nova-os/db";
import { setOrgContext } from "@nova-os/db";
import type { PostgresJsDatabase } from "drizzle-orm/postgres-js";

export async function syncMeta(
  db: Database,
  org: typeof organizations.$inferSelect,
  accessToken: string
) {
  if (!org.metaAdAccountId) return 0;

  const client = new MetaAdsClient(org.metaAdAccountId, accessToken);
  let recordsProcessed = 0;

  await db.transaction(async (tx) => {
    const txDb = tx as unknown as Database;
    await setOrgContext(tx as unknown as PostgresJsDatabase, org.id);

    const rawCampaigns = await client.getCampaigns();
    for (const raw of rawCampaigns) {
      const mapped = mapMetaCampaign(raw, org.id);
      await txDb
        .insert(adCampaigns)
        .values(mapped)
        .onConflictDoUpdate({
          target: [adCampaigns.metaCampaignId],
          set: { name: mapped.name, status: mapped.status, objective: mapped.objective },
        });
    }

    const today = new Date().toISOString().slice(0, 10);
    const rawInsights = await client.getInsights(today, today);

    const dbCampaigns = await txDb.select().from(adCampaigns);
    const campaignMap = new Map(dbCampaigns.map((c) => [c.metaCampaignId, c.id]));

    for (const raw of rawInsights) {
      const campaignDbId = campaignMap.get(raw.campaign_id);
      if (!campaignDbId) continue;

      const mapped = mapMetaInsight(raw, org.id, campaignDbId);
      await txDb
        .insert(adInsights)
        .values(mapped)
        .onConflictDoUpdate({
          target: [adInsights.orgId, adInsights.date, adInsights.campaignId],
          set: mapped,
        });
      recordsProcessed++;
    }

    await txDb.insert(syncLog).values({
      orgId: org.id,
      source: "meta",
      syncType: "poll",
      status: "completed",
      recordsProcessed,
      completedAt: new Date(),
    });
  });

  return recordsProcessed;
}
