import { pgTable, uuid, varchar, timestamp, pgEnum, uniqueIndex } from "drizzle-orm/pg-core";

export const orgStatusEnum = pgEnum("org_status", ["active", "inactive", "onboarding"]);

export const organizations = pgTable(
  "organizations",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    name: varchar("name", { length: 255 }).notNull(),
    shopifyDomain: varchar("shopify_domain", { length: 255 }),
    shopifySecretArn: varchar("shopify_secret_arn", { length: 512 }),
    bostaSecretArn: varchar("bosta_secret_arn", { length: 512 }),
    metaSecretArn: varchar("meta_secret_arn", { length: 512 }),
    metaAdAccountId: varchar("meta_ad_account_id", { length: 255 }),
    status: orgStatusEnum("status").notNull().default("active"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => ({
    shopifyDomainUnique: uniqueIndex("organizations_shopify_domain_unique").on(t.shopifyDomain),
  })
);
