"use client";

import { useState } from "react";

export type UserRole = "owner" | "operations" | "finance" | "viewer";

export interface User {
  email: string;
  role: UserRole;
  orgId: string;
  name: string;
}

export function useAuth() {
  // Mock auth for development — will be replaced with Cognito
  const [user] = useState<User>({
    email: "owner@azalee.com",
    role: "owner",
    orgId: "mock-org-id",
    name: "Azalee Owner",
  });

  return {
    user,
    isLoading: false,
    isAuthenticated: true,
    logout: () => {
      localStorage.removeItem("id_token");
      window.location.href = "/login";
    },
  };
}
