import { Hono } from "hono";
import { eq, desc, sql } from "drizzle-orm";
import { employees } from "@nova-os/db";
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
      commissionType: body.commissionType,
      commissionValue: body.commissionValue !== undefined ? String(body.commissionValue) : undefined,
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
  if (body.commissionType !== undefined) values.commissionType = body.commissionType;
  if (body.commissionValue !== undefined) values.commissionValue = String(body.commissionValue);
  if (body.notes !== undefined) values.notes = body.notes;
  if (body.isActive !== undefined) values.isActive = body.isActive;

  const [updated] = await db.update(employees).set(values).where(eq(employees.id, id)).returning();
  if (!updated) return c.json({ error: "Not Found", message: "Employee not found", correlationId: crypto.randomUUID() }, 404);

  return c.json(updated);
});

export default app;
