import { Hono } from "hono";
import { eq, desc, sql } from "drizzle-orm";
import { employees, expenses } from "@nova-os/db";
import { requireRole, type HonoEnv } from "@nova-os/auth";
import { employeeCreateSchema, employeeUpdateSchema } from "@nova-os/shared";
import type { Database } from "@nova-os/db";

type Env = HonoEnv & { Variables: HonoEnv["Variables"] & { db: Database } };

const app = new Hono<Env>();

app.get("/", requireRole("finance", "r"), async (c) => {
  const db = c.get("db");
  const query = c.req.query();
  const page = Math.max(1, Number(query.page) || 1);
  const limit = Math.min(100, Math.max(1, Number(query.limit) || 25));
  const offset = (page - 1) * limit;

  const [data, countResult] = await Promise.all([
    db.select().from(employees).orderBy(desc(employees.createdAt)).limit(limit).offset(offset),
    db.select({ count: sql<number>`count(*)` }).from(employees),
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
  const body = employeeCreateSchema.parse(await c.req.json());

  const [employee] = await db
    .insert(employees)
    .values({
      orgId: claims.orgId,
      name: body.name,
      title: body.title,
      baseSalary: String(body.baseSalary),
      payDay: body.payDay,
      allowances: String(body.allowances),
      commissionType: body.commissionType ?? undefined,
      commissionValue: body.commissionValue != null ? String(body.commissionValue) : undefined,
      notes: body.notes,
      isActive: body.isActive,
    })
    .returning();

  return c.json(employee, 201);
});

app.patch("/:id", requireRole("finance", "rw"), async (c) => {
  const db = c.get("db");
  const id = c.req.param("id");
  const body = employeeUpdateSchema.parse(await c.req.json());

  const values: Record<string, unknown> = {};
  if (body.name !== undefined) values.name = body.name;
  if (body.title !== undefined) values.title = body.title;
  if (body.baseSalary !== undefined) values.baseSalary = String(body.baseSalary);
  if (body.payDay !== undefined) values.payDay = body.payDay;
  if (body.allowances !== undefined) values.allowances = String(body.allowances);
  if (body.commissionType !== undefined) values.commissionType = body.commissionType ?? null;
  if (body.commissionValue !== undefined) values.commissionValue = body.commissionValue != null ? String(body.commissionValue) : null;
  if (body.notes !== undefined) values.notes = body.notes;
  if (body.isActive !== undefined) values.isActive = body.isActive;

  const [updated] = await db.update(employees).set(values).where(eq(employees.id, id)).returning();
  if (!updated) return c.json({ error: "Not Found", message: "Employee not found", correlationId: crypto.randomUUID() }, 404);

  return c.json(updated);
});

/** Delete employee */
app.delete("/:id", requireRole("finance", "rw"), async (c) => {
  const db = c.get("db");
  const id = c.req.param("id");
  const [deleted] = await db.delete(employees).where(eq(employees.id, id)).returning();
  if (!deleted) return c.json({ error: "Not Found" }, 404);
  return c.json({ success: true });
});

/** Mark employee as paid — records payment date and creates an expense */
app.post("/:id/pay", requireRole("finance", "rw"), async (c) => {
  const db = c.get("db");
  const claims = c.get("claims");
  const id = c.req.param("id");

  const [emp] = await db.select().from(employees).where(eq(employees.id, id)).limit(1);
  if (!emp) return c.json({ error: "Not Found" }, 404);

  const totalPay = Number(emp.baseSalary) + Number(emp.allowances);

  await db.update(employees).set({ lastPaidAt: new Date() }).where(eq(employees.id, id));

  await db.insert(expenses).values({
    orgId: claims.orgId,
    category: "salary",
    description: `Salary payment: ${emp.name} (${emp.title})`,
    amount: String(totalPay),
    date: new Date().toISOString().slice(0, 10),
    isRecurring: false,
  });

  return c.json({ success: true, paidAmount: totalPay, paidAt: new Date() });
});

export default app;
