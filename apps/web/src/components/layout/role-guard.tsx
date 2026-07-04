"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth, type UserRole } from "@/lib/hooks/use-auth";

type AccessLevel = "r" | "rw";

// Define what each role can access
const rolePermissions: Record<UserRole, Record<string, AccessLevel>> = {
  owner: {
    orders: "rw",
    inventory: "rw",
    shipping: "rw",
    customers: "rw",
    returns: "rw",
    analytics: "rw",
    finance: "rw",
    settings: "rw",
  },
  operations: {
    orders: "rw",
    inventory: "rw",
    shipping: "rw",
    customers: "rw",
    returns: "rw",
  },
  finance: {
    orders: "r",
    shipping: "r",
    customers: "r",
    returns: "r",
    analytics: "r",
    finance: "rw",
  },
  viewer: {
    orders: "r",
    inventory: "r",
    shipping: "r",
    customers: "r",
    returns: "r",
    analytics: "r",
    finance: "r",
  },
};

// Default landing page per role
const defaultPage: Record<UserRole, string> = {
  owner: "/home",
  operations: "/home",
  finance: "/home",
  viewer: "/home",
};

export function hasAccess(
  role: UserRole,
  resource: string,
  requiredAccess: AccessLevel = "r"
): boolean {
  // Home is accessible to all roles
  if (resource === "home") return true;

  const perms = rolePermissions[role];
  const perm = perms[resource];
  if (!perm) return false;
  if (requiredAccess === "rw") return perm === "rw";
  return true;
}

interface RoleGuardProps {
  resource: string;
  access?: AccessLevel;
  children: React.ReactNode;
}

export function RoleGuard({
  resource,
  access = "r",
  children,
}: RoleGuardProps) {
  const { user } = useAuth();
  const router = useRouter();
  if (!user) return null;
  const allowed = hasAccess(user.role, resource, access);

  useEffect(() => {
    if (!allowed) {
      router.replace(defaultPage[user.role]);
    }
  }, [allowed, user.role, router]);

  if (!allowed) {
    return null;
  }

  return <>{children}</>;
}
