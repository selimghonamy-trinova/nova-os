import { z } from "zod";

export const adAccountSchema = z.object({ adAccountId: z.string().trim().min(1).max(255) });
export const bostaKeySchema = z.object({ apiKey: z.string().trim().min(1).max(1024) });
