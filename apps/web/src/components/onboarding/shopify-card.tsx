"use client";

import { useState } from "react";
import { CheckCircle2 } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { startShopify, type OnboardingStatus } from "@/lib/hooks/use-onboarding";

export function ShopifyCard({ status }: { status: OnboardingStatus["shopify"] }) {
  const [shop, setShop] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (status.connected) {
    return (
      <Card className="p-4 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <CheckCircle2 className="h-5 w-5 text-green-600" />
          <span className="font-medium">Shopify</span>
        </div>
        <span className="text-sm text-muted-foreground">{status.shopDomain}</span>
      </Card>
    );
  }

  async function connect() {
    setBusy(true);
    setError(null);
    try {
      await startShopify(shop.trim());
    } catch {
      setError("Couldn't start Shopify connect. Check the store domain and try again.");
      setBusy(false);
    }
  }

  return (
    <Card className="p-4 space-y-3">
      <div className="font-medium">Connect Shopify</div>
      <div className="space-y-1">
        <Label htmlFor="shop">Store domain</Label>
        <Input id="shop" placeholder="your-store.myshopify.com" value={shop} onChange={(e) => setShop(e.target.value)} />
      </div>
      {error && <p className="text-sm text-destructive">{error}</p>}
      <Button onClick={connect} disabled={busy || !shop.trim()}>{busy ? "Redirecting…" : "Connect"}</Button>
    </Card>
  );
}
