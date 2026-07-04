"use client";

import { useState } from "react";
import { CheckCircle2 } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { startMeta, useMetaAdAccounts, useSelectAdAccount, type OnboardingStatus } from "@/lib/hooks/use-onboarding";

export function MetaCard({ status }: { status: OnboardingStatus["meta"] }) {
  const [busy, setBusy] = useState(false);
  const [selected, setSelected] = useState("");
  const accounts = useMetaAdAccounts(status.connected && !status.adAccountSelected);
  const save = useSelectAdAccount();

  if (status.connected && status.adAccountSelected) {
    return (
      <Card className="p-4 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <CheckCircle2 className="h-5 w-5 text-green-600" />
          <span className="font-medium">Meta</span>
        </div>
        <span className="text-sm text-muted-foreground">{status.adAccountId}</span>
      </Card>
    );
  }

  if (!status.connected) {
    async function connect() {
      setBusy(true);
      try {
        await startMeta();
      } catch {
        setBusy(false);
      }
    }
    return (
      <Card className="p-4 space-y-3">
        <div className="font-medium">Connect Meta</div>
        <Button onClick={connect} disabled={busy}>{busy ? "Redirecting…" : "Connect with Meta"}</Button>
      </Card>
    );
  }

  return (
    <Card className="p-4 space-y-3">
      <div className="font-medium">Choose an ad account</div>
      <div className="space-y-1">
        <Label>Ad account</Label>
        <Select value={selected} onValueChange={setSelected}>
          <SelectTrigger>
            <SelectValue placeholder={accounts.isLoading ? "Loading…" : "Select an ad account"} />
          </SelectTrigger>
          <SelectContent>
            {(accounts.data?.accounts ?? []).map((a) => (
              <SelectItem key={a.id} value={a.id}>{a.name}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <Button onClick={() => save.mutate(selected)} disabled={!selected || save.isPending}>{save.isPending ? "Saving…" : "Save"}</Button>
    </Card>
  );
}
