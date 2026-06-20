import { z } from "zod";

export const expenseCreateSchema = z.object({
  category: z.enum(["photo_shoot", "content_creation", "pr_influencer", "subscription", "packaging_bulk", "salary", "other"]),
  description: z.string().min(1).max(512),
  amount: z.coerce.number().positive(),
  date: z.string().date(),
  isRecurring: z.boolean().default(false),
  recurringInterval: z.enum(["weekly", "monthly", "yearly"]).optional(),
});

export const expenseUpdateSchema = expenseCreateSchema.partial();

export type ExpenseCreate = z.infer<typeof expenseCreateSchema>;
