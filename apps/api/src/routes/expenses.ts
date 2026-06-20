import { Hono } from "hono";
import { eq, desc, asc, sql, and, gte, lte } from "drizzle-orm";
import { expenses } from "@nova-os/db";
import { requireRole, type HonoEnv } from "@nova-os/auth";
import { expenseCreateSchema, expenseUpdateSchema } from "@nova-os/shared";
import type { Database } from "@nova-os/db";

type Env = HonoEnv & { Variables: HonoEnv["Variables"] & { db: Database } };

const app = new Hono<Env>();

app.get("/", requireRole("finance", "r"), async (c) => {
  const db = c.get("db");
  const query = c.req.query();
  const page = Math.max(1, Number(query.page) || 1);
  const limit = Math.min(100, Math.max(1, Number(query.limit) || 25));
  const offset = (page - 1) * limit;

  const conditions = [];
  if (query.category) conditions.push(eq(expenses.category, query.category as any));
  if (query.from) conditions.push(gte(expenses.date, query.from));
  if (query.to) conditions.push(lte(expenses.date, query.to));

  const where = conditions.length > 0 ? and(...conditions) : undefined;

  const [data, countResult] = await Promise.all([
    db.select().from(expenses).where(where).orderBy(desc(expenses.date)).limit(limit).offset(offset),
    db.select({ count: sql<number>`count(*)` }).from(expenses).where(where),
  ]);

  const total = Number(countResult[0].count);

  return c.json({
    data,
    total,
    page,
    limit,
    totalPages: Math.ceil(total / limit),
  });
});

app.post("/", requireRole("finance", "rw"), async (c) => {
  const db = c.get("db");
  const claims = c.get("claims");
  const body = expenseCreateSchema.parse(await c.req.json());

  const [expense] = await db
    .insert(expenses)
    .values({
      orgId: claims.orgId,
      category: body.category,
      description: body.description,
      amount: String(body.amount),
      date: body.date,
      isRecurring: body.isRecurring,
      recurringInterval: body.recurringInterval,
    })
    .returning();

  return c.json(expense, 201);
});

app.patch("/:id", requireRole("finance", "rw"), async (c) => {
  const db = c.get("db");
  const id = c.req.param("id");
  const body = expenseUpdateSchema.parse(await c.req.json());

  const values: Record<string, unknown> = {};
  if (body.category !== undefined) values.category = body.category;
  if (body.description !== undefined) values.description = body.description;
  if (body.amount !== undefined) values.amount = String(body.amount);
  if (body.date !== undefined) values.date = body.date;
  if (body.isRecurring !== undefined) values.isRecurring = body.isRecurring;
  if (body.recurringInterval !== undefined) values.recurringInterval = body.recurringInterval;

  const [updated] = await db.update(expenses).set(values).where(eq(expenses.id, id)).returning();
  if (!updated) return c.json({ error: "Not Found", message: "Expense not found", correlationId: crypto.randomUUID() }, 404);

  return c.json(updated);
});

app.delete("/:id", requireRole("finance", "rw"), async (c) => {
  const db = c.get("db");
  const id = c.req.param("id");

  const [deleted] = await db.delete(expenses).where(eq(expenses.id, id)).returning();
  if (!deleted) return c.json({ error: "Not Found", message: "Expense not found", correlationId: crypto.randomUUID() }, 404);

  return c.json({ success: true });
});

export default app;
