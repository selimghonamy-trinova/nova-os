-- Enforce one Shopify store per org (cross-tenant reuse guard).
-- Postgres unique indexes treat NULLs as distinct, so onboarding orgs
-- (null shopify_domain) are unaffected. Re-runnable via IF NOT EXISTS.
CREATE UNIQUE INDEX IF NOT EXISTS "organizations_shopify_domain_unique"
  ON "organizations" ("shopify_domain");
