import { z } from "zod";

export const signupSchema = z.object({
  firstName: z.string().trim().min(1).max(255),
  lastName: z.string().trim().min(1).max(255),
  company: z.string().trim().min(1).max(255),
  email: z.string().trim().email().max(255),
  // Cognito default policy: >=8 chars, upper+lower+number+symbol. Enforce length here;
  // Cognito is the source of truth for complexity and returns InvalidPasswordException.
  password: z.string().min(8).max(256),
});

export const confirmSignupSchema = z.object({
  email: z.string().trim().email(),
  code: z.string().regex(/^\d{6}$/, "code must be 6 digits"),
});

export type SignupInput = z.infer<typeof signupSchema>;
export type ConfirmSignupInput = z.infer<typeof confirmSignupSchema>;
