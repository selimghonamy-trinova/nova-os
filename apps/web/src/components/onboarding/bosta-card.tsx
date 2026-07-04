"use client";

import { useState } from "react";
import { CheckCircle2 } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { useConnectBosta, type OnboardingStatus } from "@/lib/hooks/use-onboarding";

export function BostaCard({ status }: { status: OnboardingStatus["bosta"] }) {
  const [apiKey, setApiKey] = useState("");
  const [error, setError] = useState<string | null>(null);
  const connect = useConnectBosta();

  if (status.connected) {
    return (
      <Card className="p-4 flex items-center gap-2">
        <CheckCircle2 className="h-5 w-5 text-green-600" />
        <span className="font-medium">Bosta</span>
      </Card>
    );
  }

  async function submit() {
    setError(null);
    try {
      await connect.mutateAsync(apiKey.trim());
    } catch {
      setError("Bosta rejected this API key.");
    }
  }

  return (
    <Card className="p-4 space-y-3">
      <div className="font-medium">Connect Bosta</div>
      <div className="space-y-1">
        <Label htmlFor="bosta-key">API key</Label>
        <Input id="bosta-key" value={apiKey} onChange={(e) => setApiKey(e.target.value)} />
      </div>
      {error && <p className="text-sm text-destructive">{error}</p>}
      <Button onClick={submit} disabled={connect.isPending || !apiKey.trim()}>{connect.isPending ? "Checking…" : "Connect"}</Button>
    </Card>
  );
}
