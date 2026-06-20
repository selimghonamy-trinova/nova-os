import { z } from "zod";

export const employeeCreateSchema = z.object({
  name: z.string().min(1).max(255),
  title: z.string().max(255).optional(),
  baseSalary: z.coerce.number().nonnegative(),
  payDay: z.coerce.number().int().min(1).max(28).default(1),
  allowances: z.coerce.number().nonnegative().default(0),
  commissionType: z.enum(["percentage", "fixed_per_order"]).optional(),
  commissionValue: z.coerce.number().nonnegative().optional(),
  notes: z.string().optional(),
  isActive: z.boolean().default(true),
});

export const employeeUpdateSchema = employeeCreateSchema.partial();

export type EmployeeCreate = z.infer<typeof employeeCreateSchema>;
