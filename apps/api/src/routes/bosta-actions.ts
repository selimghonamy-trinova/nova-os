import { Hono } from "hono";
import { requireRole, type HonoEnv } from "@nova-os/auth";
import { BostaClient } from "@nova-os/bosta";
import { S3Client, PutObjectCommand, GetObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { GetSecretValueCommand, SecretsManagerClient } from "@aws-sdk/client-secrets-manager";
import { organizations } from "@nova-os/db";
import { eq } from "drizzle-orm";
import type { Database } from "@nova-os/db";
import { z } from "zod";

type Env = HonoEnv & { Variables: HonoEnv["Variables"] & { db: Database } };

const s3 = new S3Client({});
const secretsManager = new SecretsManagerClient({});
const BUCKET = process.env.BUCKET_NAME!;

async function getBostaClient(db: Database, orgId: string): Promise<BostaClient> {
  const [org] = await db.select().from(organizations).where(eq(organizations.id, orgId)).limit(1);
  if (!org?.bostaSecretArn) throw new Error("Bosta not configured for this organization");

  const secret = await secretsManager.send(
    new GetSecretValueCommand({ SecretId: org.bostaSecretArn })
  );
  return new BostaClient(secret.SecretString!);
}

const app = new Hono<Env>();

app.post("/print-awb", requireRole("shipping:actions", "rw"), async (c) => {
  const db = c.get("db");
  const claims = c.get("claims");
  const { trackingNumbers } = z
    .object({ trackingNumbers: z.array(z.string()).min(1).max(50) })
    .parse(await c.req.json());

  const client = await getBostaClient(db, claims.orgId);
  const pdfBuffer = await client.printAwb(trackingNumbers);

  const key = `${claims.orgId}/awb/${trackingNumbers.join("-")}.pdf`;
  await s3.send(new PutObjectCommand({ Bucket: BUCKET, Key: key, Body: pdfBuffer, ContentType: "application/pdf" }));

  const url = await getSignedUrl(s3, new GetObjectCommand({ Bucket: BUCKET, Key: key }), { expiresIn: 900 });
  return c.json({ url, key });
});

app.post("/create-pickup", requireRole("shipping:actions", "rw"), async (c) => {
  const db = c.get("db");
  const claims = c.get("claims");
  const body = await c.req.json();

  const client = await getBostaClient(db, claims.orgId);
  const pickup = await client.createPickup(body);
  return c.json(pickup, 201);
});

app.get("/pickup/:id", requireRole("shipping:actions", "rw"), async (c) => {
  const db = c.get("db");
  const claims = c.get("claims");

  const client = await getBostaClient(db, claims.orgId);
  const pickup = await client.getPickup(c.req.param("id"));
  return c.json(pickup);
});

export default app;
