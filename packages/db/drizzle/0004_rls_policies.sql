-- Enable + FORCE row-level security and per-tenant isolation policies.
-- FORCE is required, otherwise the table OWNER bypasses policies.
-- (Superusers still bypass RLS — the app connects as a non-superuser role.)
-- Re-runnable: policies are dropped before being (re)created.
-- Each section (delimited by the breakpoint marker) is exactly one statement.

-- organizations: SELECT/UPDATE/DELETE scoped to current org; INSERT permissive
-- (signup creates a new org before any context exists; only the controlled
-- unauthenticated signup path inserts orgs).
ALTER TABLE "organizations" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "organizations" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
DROP POLICY IF EXISTS "org_isolation" ON "organizations";
--> statement-breakpoint
DROP POLICY IF EXISTS "org_insert" ON "organizations";
--> statement-breakpoint
CREATE POLICY "org_isolation" ON "organizations"
  FOR ALL
  USING (id = current_setting('app.current_org', true)::uuid)
  WITH CHECK (id = current_setting('app.current_org', true)::uuid);
--> statement-breakpoint
CREATE POLICY "org_insert" ON "organizations"
  FOR INSERT
  WITH CHECK (true);
--> statement-breakpoint

-- org-scoped tables: full isolation on org_id.
DO $$
DECLARE
  t text;
  org_tables text[] := ARRAY[
    'users','products','variants','cost_inputs','orders','order_line_items',
    'refunds_returns','shipments','ad_campaigns','ad_insights','daily_metrics',
    'sync_log','expenses','employees','campaign_product_mappings'
  ];
BEGIN
  FOREACH t IN ARRAY org_tables LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY', t);
    EXECUTE format('DROP POLICY IF EXISTS org_isolation ON %I', t);
    EXECUTE format(
      'CREATE POLICY org_isolation ON %I FOR ALL '
      || 'USING (org_id = current_setting(''app.current_org'', true)::uuid) '
      || 'WITH CHECK (org_id = current_setting(''app.current_org'', true)::uuid)',
      t
    );
  END LOOP;
END $$;
