"use client";

import { Suspense, useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { toast } from "sonner";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/lib/hooks/use-auth";
import { useOnboardingStatus, useCompleteOnboarding } from "@/lib/hooks/use-onboarding";
import { ShopifyCard } from "@/components/onboarding/shopify-card";
import { MetaCard } from "@/components/onboarding/meta-card";
import { BostaCard } from "@/components/onboarding/bosta-card";

const PROVIDER_LABEL: Record<string, string> = { shopify: "Shopify", meta: "Meta" };

function useConnectResultToast() {
  const params = useSearchParams();
  useEffect(() => {
    const provider = ["shopify", "meta"].find((p) => params.get(p));
    if (!provider) return;
    const value = params.get(provider);
    if (value === "connected") {
      toast.success(`${PROVIDER_LABEL[provider]} connected`);
    } else if (value === "error") {
      const reason = params.get("reason");
      toast.error(reason === "conflict" ? "This store is already connected to another account." : "Couldn't connect. Please try again.");
    }
    window.history.replaceState(null, "", "/onboarding");
  }, [params]);
}

function OnboardingInner() {
  const router = useRouter();
  const { status: orgStatus } = useAuth();
  useConnectResultToast();
  const { data, isLoading, isError } = useOnboardingStatus();
  const complete = useCompleteOnboarding();

  useEffect(() => {
    if (orgStatus === "active") router.replace("/home");
  }, [orgStatus, router]);

  if (isLoading) {
    return <div className="flex min-h-screen items-center justify-center text-muted-foreground">Loading…</div>;
  }
  if (isError || !data) {
    return <div className="flex min-h-screen items-center justify-center text-muted-foreground">Couldn&apos;t load onboarding. Refresh to try again.</div>;
  }

  return (
    <div className="flex min-h-screen items-center justify-center p-4">
      <Card className="w-full max-w-lg p-6 space-y-4">
        <div className="text-center space-y-1">
          <h1 className="text-xl font-semibold">Let&apos;s connect your data</h1>
          <p className="text-sm text-muted-foreground">Connect all three to finish setup.</p>
        </div>
        <ShopifyCard status={data.shopify} />
        <MetaCard status={data.meta} />
        <BostaCard status={data.bosta} />
        <Button className="w-full" disabled={!data.canComplete || complete.isPending} onClick={() => complete.mutate()}>
          {complete.isPending ? "Finishing…" : "Finish"}
        </Button>
      </Card>
    </div>
  );
}

export default function OnboardingPage() {
  return (
    <Suspense fallback={null}>
      <OnboardingInner />
    </Suspense>
  );
}
