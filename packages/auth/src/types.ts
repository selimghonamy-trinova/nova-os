import type { UserRole } from "@nova-os/shared";

export interface AuthClaims {
  sub: string;
  orgId: string;
  role: UserRole;
  email: string;
}
