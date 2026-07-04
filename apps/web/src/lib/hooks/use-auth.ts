"use client";

import { useCallback } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { isCognitoConfigured } from "@/lib/auth/config";
import {
  getIdToken,
  signIn as cognitoSignIn,
  confirmSignUp as cognitoConfirm,
  resendCode as cognitoResend,
  signOutClient,
} from "@/lib/auth/cognito";
import { useMe, type OrgStatus, type Me } from "@/lib/hooks/use-me";

export type UserRole = "owner" | "operations" | "finance" | "viewer";

export interface User {
  email: string;
  role: UserRole;
  orgId: string;
  name: string;
}

export interface AuthState {
  user: User | null;
  org: Me["org"] | null;
  integrations: Me["integrations"] | null;
  status: OrgStatus | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  login: (email: string, password: string) => Promise<void>;
  confirm: (email: string, code: string) => Promise<void>;
  resend: (email: string) => Promise<void>;
  logout: () => void;
}

const MOCK_USER: User = {
  email: "owner@azalee.com",
  role: "owner",
  orgId: "00000000-0000-0000-0000-000000000001",
  name: "Azalee Owner",
};

export function useAuth(): AuthState {
  const queryClient = useQueryClient();
  const configured = isCognitoConfigured();
  const hasToken = typeof window !== "undefined" && !!getIdToken();
  const me = useMe(); // no-ops (disabled) unless configured + token

  const login = useCallback(async (email: string, password: string) => {
    await cognitoSignIn(email, password);
    await queryClient.invalidateQueries({ queryKey: ["me"] });
  }, [queryClient]);

  const confirm = useCallback((email: string, code: string) => cognitoConfirm(email, code), []);
  const resend = useCallback((email: string) => cognitoResend(email), []);

  const logout = useCallback(() => {
    signOutClient();
    queryClient.clear();
    if (typeof window !== "undefined") window.location.href = "/login";
  }, [queryClient]);

  // Mock mode: preserve today's behavior (always the active owner).
  if (!configured) {
    return {
      user: MOCK_USER,
      org: { id: MOCK_USER.orgId, name: "Azalee", status: "active" },
      integrations: { shopify: true, meta: true, bosta: true },
      status: "active",
      isAuthenticated: true,
      isLoading: false,
      login,
      confirm,
      resend,
      logout,
    };
  }

  // Real mode.
  if (!hasToken) {
    return {
      user: null, org: null, integrations: null, status: null,
      isAuthenticated: false, isLoading: false, login, confirm, resend, logout,
    };
  }

  const data = me.data;
  const user: User | null = data
    ? {
        email: data.user.email,
        role: data.user.role as UserRole,
        orgId: data.org.id,
        name: `${data.user.firstName} ${data.user.lastName}`.trim(),
      }
    : null;

  return {
    user,
    org: data?.org ?? null,
    integrations: data?.integrations ?? null,
    status: data?.org.status ?? null,
    isAuthenticated: !!user,
    isLoading: me.isLoading,
    login,
    confirm,
    resend,
    logout,
  };
}
