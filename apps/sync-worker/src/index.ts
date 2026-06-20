import { createDb, organizations } from "@nova-os/db";
import { eq } from "drizzle-orm";
import { SecretsManagerClient, GetSecretValueCommand } from "@aws-sdk/client-secrets-manager";
import { syncBosta } from "./bosta-sync.js";
import { syncMeta } from "./meta-sync.js";
import { computeDailyMetrics } from "./daily-metrics.js";

const secretsManager = new SecretsManagerClient({});

async function getSecret(arn: string): Promise<string> {
  const res = await secretsManager.send(new GetSecretValueCommand({ SecretId: arn }));
  return res.SecretString!;
}

export async function handler(event: { type: "sync" | "nightly" }) {
  const db = createDb(process.env.DATABASE_URL!);
  const orgs = await db.select().from(organizations).where(eq(organizations.status, "active"));

  for (const org of orgs) {
    try {
      if (event.type === "sync") {
        if (org.bostaSecretArn) {
          const apiKey = await getSecret(org.bostaSecretArn);
          await syncBosta(db, org, apiKey);
        }

        if (org.metaSecretArn && org.metaAdAccountId) {
          const token = await getSecret(org.metaSecretArn);
          await syncMeta(db, org, token);
        }
      }

      if (event.type === "nightly") {
        const yesterday = new Date();
        yesterday.setDate(yesterday.getDate() - 1);
        const dateStr = yesterday.toISOString().slice(0, 10);
        await computeDailyMetrics(db, org, dateStr);
      }
    } catch (err) {
      console.error(`Sync failed for org ${org.id}:`, err);
    }
  }
}
