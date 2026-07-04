"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/lib/hooks/use-auth";

export function AuthGuard({ children }: { children: React.ReactNode }) {
  const { isAuthenticated, isLoading, status } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (isLoading) return;
    if (!isAuthenticated) {
      router.replace("/login");
    } else if (status === "onboarding") {
      router.replace("/onboarding");
    }
  }, [isAuthenticated, isLoading, status, router]);

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center text-muted-foreground">
        Loading…
      </div>
    );
  }
  if (!isAuthenticated) return null;
  if (status === "onboarding") return null;
  if (status !== "active") {
    return (
      <div className="flex min-h-screen items-center justify-center p-4 text-center text-muted-foreground">
        <div>
          <p className="text-lg font-medium text-foreground">Your account is inactive</p>
          <p className="text-sm">Please contact support to reactivate your organization.</p>
        </div>
      </div>
    );
  }
  return <>{children}</>;
}
