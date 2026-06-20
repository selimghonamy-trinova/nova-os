"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  Store,
  Truck,
  BarChart3,
  CheckCircle2,
  Plus,
  Trash2,
  ArrowRight,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

/* ---------- types ---------- */

interface InviteRow {
  id: string;
  email: string;
  role: string;
}

/* ---------- step 1: welcome ---------- */

function StepWelcome({ onNext }: { onNext: () => void }) {
  return (
    <div className="flex flex-col items-center text-center space-y-6 max-w-md mx-auto">
      {/* Logo */}
      <div className="flex h-14 w-14 items-center justify-center rounded-xl bg-primary text-primary-foreground font-bold text-2xl">
        N
      </div>

      <div className="space-y-2">
        <h1 className="text-3xl font-bold tracking-tight">Welcome to Nova OS</h1>
        <p className="text-muted-foreground">
          Let&apos;s connect your tools to get started.
        </p>
      </div>

      <Button size="lg" onClick={onNext} className="gap-2">
        Get Started
        <ArrowRight className="h-4 w-4" />
      </Button>
    </div>
  );
}

/* ---------- step 2: connect integrations ---------- */

interface IntegrationState {
  shopify: { connected: boolean; domain: string };
  bosta: { connected: boolean; apiKey: string };
  meta: { connected: boolean };
}

function IntegrationSetupCard({
  icon: Icon,
  name,
  brandColor,
  connected,
  children,
  onSkip,
}: {
  icon: React.ComponentType<{ className?: string }>;
  name: string;
  brandColor: string;
  connected: boolean;
  children: React.ReactNode;
  onSkip?: () => void;
}) {
  return (
    <Card className="flex flex-col">
      <CardHeader>
        <div className="flex items-center gap-3">
          <div
            className={cn(
              "flex h-10 w-10 items-center justify-center rounded-lg",
              brandColor
            )}
          >
            <Icon className="h-5 w-5" />
          </div>
          <div className="flex-1">
            <CardTitle className="text-base">{name}</CardTitle>
          </div>
          {connected && <Badge variant="success">Connected</Badge>}
        </div>
      </CardHeader>
      <CardContent className="flex-1 space-y-3">
        {connected ? (
          <div className="flex items-center gap-2 text-sm text-green-600 dark:text-green-400">
            <CheckCircle2 className="h-4 w-4" />
            <span>Successfully connected</span>
          </div>
        ) : (
          <>
            {children}
            {onSkip && (
              <button
                type="button"
                onClick={onSkip}
                className="text-xs text-muted-foreground hover:text-foreground underline-offset-4 hover:underline"
              >
                Skip for now
              </button>
            )}
          </>
        )}
      </CardContent>
    </Card>
  );
}

function StepIntegrations({
  onNext,
  onBack,
}: {
  onNext: () => void;
  onBack: () => void;
}) {
  const [integrations, setIntegrations] = React.useState<IntegrationState>({
    shopify: { connected: false, domain: "" },
    bosta: { connected: false, apiKey: "" },
    meta: { connected: false },
  });

  const shopifyReady = integrations.shopify.connected;

  return (
    <div className="space-y-6 max-w-4xl mx-auto w-full">
      <div className="text-center space-y-1">
        <h2 className="text-2xl font-bold tracking-tight">
          Connect Your Integrations
        </h2>
        <p className="text-muted-foreground text-sm">
          Link your store, shipping, and ads accounts.
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        {/* Shopify */}
        <IntegrationSetupCard
          icon={Store}
          name="Shopify"
          brandColor="bg-green-500/15 text-green-700 dark:text-green-400"
          connected={integrations.shopify.connected}
        >
          <div className="space-y-2">
            <Input
              placeholder="your-store.myshopify.com"
              value={integrations.shopify.domain}
              onChange={(e) =>
                setIntegrations((prev) => ({
                  ...prev,
                  shopify: { ...prev.shopify, domain: e.target.value },
                }))
              }
            />
            <Button
              size="sm"
              className="w-full"
              disabled={!integrations.shopify.domain.trim()}
              onClick={() =>
                setIntegrations((prev) => ({
                  ...prev,
                  shopify: { ...prev.shopify, connected: true },
                }))
              }
            >
              Connect Shopify
            </Button>
          </div>
        </IntegrationSetupCard>

        {/* Bosta */}
        <IntegrationSetupCard
          icon={Truck}
          name="Bosta"
          brandColor="bg-blue-500/15 text-blue-700 dark:text-blue-400"
          connected={integrations.bosta.connected}
          onSkip={() => {}}
        >
          <div className="space-y-2">
            <Input
              placeholder="API key"
              type="password"
              value={integrations.bosta.apiKey}
              onChange={(e) =>
                setIntegrations((prev) => ({
                  ...prev,
                  bosta: { ...prev.bosta, apiKey: e.target.value },
                }))
              }
            />
            <Button
              size="sm"
              variant="outline"
              className="w-full"
              disabled={!integrations.bosta.apiKey.trim()}
              onClick={() =>
                setIntegrations((prev) => ({
                  ...prev,
                  bosta: { ...prev.bosta, connected: true },
                }))
              }
            >
              Verify &amp; Connect
            </Button>
          </div>
        </IntegrationSetupCard>

        {/* Meta Ads */}
        <IntegrationSetupCard
          icon={BarChart3}
          name="Meta Ads"
          brandColor="bg-blue-500/15 text-blue-700 dark:text-blue-400"
          connected={integrations.meta.connected}
          onSkip={() => {}}
        >
          <Button
            size="sm"
            variant="outline"
            className="w-full"
            onClick={() =>
              setIntegrations((prev) => ({
                ...prev,
                meta: { connected: true },
              }))
            }
          >
            Connect Facebook
          </Button>
        </IntegrationSetupCard>
      </div>

      {!shopifyReady && (
        <p className="text-xs text-muted-foreground text-center">
          Shopify must be connected to continue.
        </p>
      )}

      <div className="flex justify-between">
        <Button variant="ghost" onClick={onBack}>
          Back
        </Button>
        <Button onClick={onNext} disabled={!shopifyReady} className="gap-2">
          Continue
          <ArrowRight className="h-4 w-4" />
        </Button>
      </div>
    </div>
  );
}

/* ---------- step 3: invite team ---------- */

function StepInviteTeam({ onFinish }: { onFinish: () => void }) {
  const [rows, setRows] = React.useState<InviteRow[]>([
    { id: crypto.randomUUID(), email: "", role: "operations" },
  ]);

  function addRow() {
    setRows((prev) => [
      ...prev,
      { id: crypto.randomUUID(), email: "", role: "operations" },
    ]);
  }

  function removeRow(id: string) {
    setRows((prev) => prev.filter((r) => r.id !== id));
  }

  function updateRow(id: string, field: keyof InviteRow, value: string) {
    setRows((prev) =>
      prev.map((r) => (r.id === id ? { ...r, [field]: value } : r))
    );
  }

  return (
    <div className="space-y-6 max-w-lg mx-auto w-full">
      <div className="text-center space-y-1">
        <h2 className="text-2xl font-bold tracking-tight">Invite Your Team</h2>
        <p className="text-muted-foreground text-sm">
          Add team members so they can access Nova OS.
        </p>
      </div>

      <Card>
        <CardContent className="pt-6 space-y-3">
          {rows.map((row) => (
            <div key={row.id} className="flex items-center gap-2">
              <Input
                placeholder="team@example.com"
                type="email"
                value={row.email}
                onChange={(e) => updateRow(row.id, "email", e.target.value)}
                className="flex-1"
              />
              <Select
                value={row.role}
                onValueChange={(v) => updateRow(row.id, "role", v)}
              >
                <SelectTrigger className="w-[140px]">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="operations">Operations</SelectItem>
                  <SelectItem value="finance">Finance</SelectItem>
                  <SelectItem value="viewer">Viewer</SelectItem>
                </SelectContent>
              </Select>
              <Button
                variant="ghost"
                size="icon"
                onClick={() => removeRow(row.id)}
                disabled={rows.length === 1}
              >
                <Trash2 className="h-4 w-4" />
              </Button>
            </div>
          ))}

          <Button
            variant="outline"
            size="sm"
            onClick={addRow}
            className="gap-1"
          >
            <Plus className="h-3 w-3" />
            Add another
          </Button>
        </CardContent>
      </Card>

      <div className="flex flex-col items-center gap-3">
        <Button onClick={onFinish} size="lg" className="w-full max-w-xs">
          Finish Setup
        </Button>
        <button
          type="button"
          onClick={onFinish}
          className="text-sm text-muted-foreground hover:text-foreground underline-offset-4 hover:underline"
        >
          Skip — I&apos;ll do this later
        </button>
      </div>
    </div>
  );
}

/* ---------- main page ---------- */

export default function SetupPage() {
  const router = useRouter();
  const [step, setStep] = React.useState(1);

  function handleFinish() {
    router.push("/analytics");
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-background p-4 md:p-8">
      {/* Step indicator */}
      <div className="w-full max-w-4xl space-y-8">
        <div className="flex justify-center gap-2">
          {[1, 2, 3].map((s) => (
            <div
              key={s}
              className={cn(
                "h-2 w-8 rounded-full transition-colors",
                s === step
                  ? "bg-primary"
                  : s < step
                    ? "bg-primary/40"
                    : "bg-muted"
              )}
            />
          ))}
        </div>

        {step === 1 && <StepWelcome onNext={() => setStep(2)} />}
        {step === 2 && (
          <StepIntegrations
            onNext={() => setStep(3)}
            onBack={() => setStep(1)}
          />
        )}
        {step === 3 && <StepInviteTeam onFinish={handleFinish} />}
      </div>
    </div>
  );
}
