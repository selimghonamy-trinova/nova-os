// One-time seed for the single-tenant Azalee instance.
//
// What it does:
//   1. Pushes Azalee's existing provider tokens into AWS Secrets Manager
//      (canonical shapes: shopify + meta as JSON, bosta as a raw string).
//   2. Upserts the Azalee `organizations` row with those secret ARNs so the
//      app treats Azalee as already-connected (skips the OAuth wizard).
//   3. Optionally upserts `users` rows (only if AZALEE_USERS is provided).
//
// The org/user writes run in ONE transaction with `app.current_org` set, so the
// script works whether DATABASE_URL connects as the Supabase `postgres` owner
// (bypasses RLS) OR as the `nova_app` role (RLS enforced — set_config lets the
// inserts pass the org_isolation WITH CHECK).
//
// Usage (run from repo root):
//   DATABASE_URL="postgresql://nova_app.<ref>:<pw>@<pooler-host>:5432/postgres?sslmode=require" \
//   AWS_REGION=me-south-1 AWS_ACCESS_KEY_ID=... AWS_SECRET_ACCESS_KEY=... \
//   node scripts/seed-azalee.mjs
//
// Reads Azalee tokens from .env.local:
//   SHOPIFY_DOMAIN, SHOPIFY_ACCESS_TOKEN, BOSTA_API_KEY, META_ACCESS_TOKEN, META_AD_ACCOUNT_ID
//
// Optional user rows — AZALEE_USERS as a JSON array (cognitoSub = the Cognito `sub`):
//   AZALEE_USERS='[{"cognitoSub":"<sub>","email":"owner@azalee.com","role":"owner","firstName":"Azalee","lastName":"Owner"}]'

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import postgres from "postgres";
import {
  SecretsManagerClient,
  CreateSecretCommand,
  PutSecretValueCommand,
  ResourceExistsException,
} from "@aws-sdk/client-secrets-manager";

// Best-effort load of .env.local (Azalee provider tokens live here). process.env
// still wins, so CLI-provided DATABASE_URL / AWS creds override the file values.
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const fileEnv = {};
try {
  const content = fs.readFileSync(path.join(ROOT, ".env.local"), "utf-8");
  for (const line of content.split("\n")) {
    const [k, ...rest] = line.split("=");
    if (k && rest.length) fileEnv[k.trim()] = rest.join("=").trim();
  }
} catch {
  /* no .env.local — rely entirely on process.env */
}

// Azalee's org id — must match the `custom:org_id` set on the Cognito users.
const ORG_ID = "00000000-0000-0000-0000-000000000001";
const VALID_ROLES = new Set(["owner", "operations", "finance", "viewer"]);

function val(name) {
  return process.env[name] ?? fileEnv[name];
}
function requireEnv(name) {
  const v = val(name);
  if (!v) throw new Error(`Missing required env: ${name} (set it in the shell or .env.local)`);
  return v;
}

const region = val("AWS_REGION") || "me-south-1";
const sm = new SecretsManagerClient({ region });

/** Create (or overwrite) a per-org secret; returns its ARN. */
async function putSecret(name, value) {
  try {
    const r = await sm.send(new CreateSecretCommand({ Name: name, SecretString: value }));
    return r.ARN;
  } catch (e) {
    if (e instanceof ResourceExistsException) {
      const r = await sm.send(new PutSecretValueCommand({ SecretId: name, SecretString: value }));
      return r.ARN;
    }
    throw e;
  }
}

const DATABASE_URL = requireEnv("DATABASE_URL");
if (DATABASE_URL.includes("localhost") || DATABASE_URL.includes("127.0.0.1")) {
  throw new Error(
    "DATABASE_URL points at localhost — set it to the Supabase connection string before seeding."
  );
}

const shopifyDomain = requireEnv("SHOPIFY_DOMAIN");
const metaAdAccountId = val("META_AD_ACCOUNT_ID") || null;

// Parse + validate optional user rows up front so we fail before touching AWS.
const users = JSON.parse(val("AZALEE_USERS") || "[]");
for (const u of users) {
  for (const f of ["cognitoSub", "email", "role", "firstName", "lastName"]) {
    if (!u[f]) throw new Error(`AZALEE_USERS entry missing "${f}": ${JSON.stringify(u)}`);
  }
  if (!VALID_ROLES.has(u.role)) throw new Error(`Invalid role "${u.role}" (owner|operations|finance|viewer)`);
}

const sql = postgres(DATABASE_URL, { max: 1 });
try {
  // 1) Provider tokens → Secrets Manager, in the shapes the app reads back.
  const shopifyArn = await putSecret(
    `nova-os/${ORG_ID}/shopify`,
    JSON.stringify({
      shop: shopifyDomain,
      accessToken: requireEnv("SHOPIFY_ACCESS_TOKEN"),
      scope: "read_orders,read_products",
    })
  );
  const metaArn = await putSecret(
    `nova-os/${ORG_ID}/meta`,
    JSON.stringify({ accessToken: requireEnv("META_ACCESS_TOKEN"), tokenType: "bearer" })
  );
  const bostaArn = await putSecret(`nova-os/${ORG_ID}/bosta`, requireEnv("BOSTA_API_KEY"));

  // 2) Org + users in one tx (set_config so this also works as the nova_app role).
  await sql.begin(async (tx) => {
    await tx`select set_config('app.current_org', ${ORG_ID}, true)`;

    await tx`
      insert into organizations
        (id, name, status, shopify_domain, shopify_secret_arn, meta_secret_arn, meta_ad_account_id, bosta_secret_arn)
      values
        (${ORG_ID}, 'Azalee', 'active', ${shopifyDomain}, ${shopifyArn}, ${metaArn}, ${metaAdAccountId}, ${bostaArn})
      on conflict (id) do update set
        status = 'active',
        shopify_domain = excluded.shopify_domain,
        shopify_secret_arn = excluded.shopify_secret_arn,
        meta_secret_arn = excluded.meta_secret_arn,
        meta_ad_account_id = excluded.meta_ad_account_id,
        bosta_secret_arn = excluded.bosta_secret_arn`;

    for (const u of users) {
      await tx`
        insert into users (org_id, cognito_sub, email, role, first_name, last_name)
        values (${ORG_ID}, ${u.cognitoSub}, ${u.email}, ${u.role}, ${u.firstName}, ${u.lastName})
        on conflict (cognito_sub) do update set
          email = excluded.email,
          role = excluded.role,
          first_name = excluded.first_name,
          last_name = excluded.last_name`;
    }
  });

  console.log("✓ Seeded Azalee org + secrets");
  console.log("  shopify:", shopifyArn);
  console.log("  meta:   ", metaArn);
  console.log("  bosta:  ", bostaArn);
  console.log(`  users:   ${users.length} inserted/updated`);
} finally {
  await sql.end();
}
