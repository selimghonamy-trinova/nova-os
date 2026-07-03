import { describe, it, expect, afterAll } from "vitest";
import postgres from "postgres";

const url = process.env.DATABASE_URL;
const d = url ? describe : describe.skip;

d("organizations.shopify_domain uniqueness", () => {
  const sql = postgres(url!, { max: 1 });
  const ids: string[] = [];

  afterAll(async () => {
    for (const id of ids) await sql`delete from organizations where id = ${id}`;
    await sql.end();
  });

  it("rejects a second org with the same shopify_domain", async () => {
    const dom = `dup-${Date.now()}.myshopify.com`;
    const [a] = await sql`insert into organizations (name, shopify_domain, status) values ('A', ${dom}, 'onboarding') returning id`;
    ids.push(a.id);
    await expect(
      sql`insert into organizations (name, shopify_domain, status) values ('B', ${dom}, 'onboarding') returning id`
    ).rejects.toThrow(/unique|duplicate/i);
  });

  it("allows many orgs with null shopify_domain", async () => {
    const [a] = await sql`insert into organizations (name, status) values ('N1', 'onboarding') returning id`;
    const [b] = await sql`insert into organizations (name, status) values ('N2', 'onboarding') returning id`;
    ids.push(a.id, b.id);
    expect(a.id).not.toBe(b.id);
  });
});
