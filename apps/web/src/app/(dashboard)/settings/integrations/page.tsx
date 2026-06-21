"use client";

import * as React from "react";
import { Store, Truck, BarChart3, ChevronDown, ChevronUp, Plus, X, Info } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import {
  IntegrationCard,
  type IntegrationStatus,
} from "@/components/settings/integration-card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { Badge } from "@/components/ui/badge";
import { formatCurrency } from "@/lib/utils";

/* ---------- local types ---------- */

interface IntegrationState {
  status: IntegrationStatus;
  details?: string;
  lastSync?: string;
}

interface CampaignMapping {
  id: string;
  campaignId: string;
  campaignName: string;
  productId: string;
  productTitle: string;
}

const shippingZones = [
  { zone: "Cairo", baseRate: 45, codFee: 10, delivery: "1-2 days" },
  { zone: "Alexandria", baseRate: 55, codFee: 10, delivery: "2-3 days" },
  { zone: "Delta", baseRate: 65, codFee: 15, delivery: "2-4 days" },
  { zone: "Upper Egypt", baseRate: 80, codFee: 15, delivery: "3-5 days" },
  { zone: "Red Sea", baseRate: 90, codFee: 20, delivery: "4-6 days" },
];

/* ---------- page ---------- */

export default function SettingsIntegrationsPage() {
  const [integrations, setIntegrations] = React.useState<
    Record<string, IntegrationState>
  >({
    shopify: {
      status: "connected",
      details: "azalee-store.myshopify.com",
      lastSync: "2 minutes ago",
    },
    bosta: {
      status: "connected",
      details: "API key ending in ...x4f9",
      lastSync: "15 minutes ago",
    },
    meta: {
      status: "disconnected",
    },
  });

  const [bostaExpanded, setBostaExpanded] = React.useState(false);

  // Campaign -> Product mapping state (local, no API data since Meta is disconnected)
  const [mappings, setMappings] = React.useState<CampaignMapping[]>([]);
  const [dialogOpen, setDialogOpen] = React.useState(false);

  function connect(key: string, details: string) {
    setIntegrations((prev) => ({
      ...prev,
      [key]: { status: "connected", details, lastSync: "Just now" },
    }));
  }

  function disconnect(key: string) {
    setIntegrations((prev) => ({
      ...prev,
      [key]: { status: "disconnected" },
    }));
  }

  function removeMapping(id: string) {
    setMappings((prev) => prev.filter((m) => m.id !== id));
  }

  // Group mappings by campaign
  const groupedMappings = React.useMemo(() => {
    const groups: Record<string, CampaignMapping[]> = {};
    for (const m of mappings) {
      if (!groups[m.campaignId]) groups[m.campaignId] = [];
      groups[m.campaignId].push(m);
    }
    return groups;
  }, [mappings]);

  const isMetaConnected = integrations.meta?.status === "connected";

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Integrations</h1>
        <p className="text-muted-foreground text-sm">
          Manage your connected services and API keys.
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        {/* Shopify */}
        <IntegrationCard
          name="Shopify"
          icon={Store}
          description="Sync orders, products, and inventory"
          status={integrations.shopify.status}
          brandColor="bg-green-500/15 text-green-700 dark:text-green-400"
          connectedDetails={integrations.shopify.details}
          lastSync={integrations.shopify.lastSync}
          onConnect={() => connect("shopify", "azalee-store.myshopify.com")}
          onDisconnect={() => disconnect("shopify")}
        />

        {/* Bosta */}
        <IntegrationCard
          name="Bosta"
          icon={Truck}
          description="Shipping, tracking, and COD reconciliation"
          status={integrations.bosta.status}
          brandColor="bg-blue-500/15 text-blue-700 dark:text-blue-400"
          connectedDetails={integrations.bosta.details}
          lastSync={integrations.bosta.lastSync}
          onConnect={() => connect("bosta", "API key ending in ...x4f9")}
          onDisconnect={() => disconnect("bosta")}
        >
          {integrations.bosta.status === "connected" && (
            <div className="space-y-2">
              <Button
                variant="ghost"
                size="sm"
                className="w-full justify-between text-xs"
                onClick={() => setBostaExpanded((prev) => !prev)}
              >
                Shipping Zones & Rates
                {bostaExpanded ? (
                  <ChevronUp className="h-3 w-3" />
                ) : (
                  <ChevronDown className="h-3 w-3" />
                )}
              </Button>
              {bostaExpanded && (
                <div className="rounded-md border">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead className="text-xs">Zone</TableHead>
                        <TableHead className="text-xs">Base Rate</TableHead>
                        <TableHead className="text-xs">COD Fee</TableHead>
                        <TableHead className="text-xs">Est. Delivery</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {shippingZones.map((zone) => (
                        <TableRow key={zone.zone}>
                          <TableCell className="text-xs font-medium">
                            {zone.zone}
                          </TableCell>
                          <TableCell className="text-xs">
                            {formatCurrency(zone.baseRate)}
                          </TableCell>
                          <TableCell className="text-xs">
                            {formatCurrency(zone.codFee)}
                          </TableCell>
                          <TableCell className="text-xs text-muted-foreground">
                            {zone.delivery}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              )}
            </div>
          )}
        </IntegrationCard>

        {/* Meta Ads */}
        <IntegrationCard
          name="Meta Ads"
          icon={BarChart3}
          description="Ad spend, ROAS, and campaign performance"
          status={integrations.meta.status}
          brandColor="bg-blue-500/15 text-blue-700 dark:text-blue-400"
          connectedDetails={integrations.meta.details}
          lastSync={integrations.meta.lastSync}
          onConnect={() => connect("meta", "Azalee Business (fb-123)")}
          onDisconnect={() => disconnect("meta")}
        />
      </div>

      {/* Campaign -> Product Mapping */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="text-base">Campaign &rarr; Product Mapping</CardTitle>
              <CardDescription className="mt-1">
                Map ad campaigns to products to calculate per-product CAC (Customer Acquisition Cost)
              </CardDescription>
            </div>
            {isMetaConnected && (
              <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
                <DialogTrigger asChild>
                  <Button size="sm">
                    <Plus className="h-4 w-4 mr-1" />
                    Add Mapping
                  </Button>
                </DialogTrigger>
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle>Add Campaign &rarr; Product Mapping</DialogTitle>
                    <DialogDescription>
                      Select a campaign and the products it promotes. Ad spend will be split equally across mapped products.
                    </DialogDescription>
                  </DialogHeader>
                  <div className="py-8 text-center text-muted-foreground text-sm">
                    No campaigns available. Campaign data will appear once Meta Ads syncs.
                  </div>
                  <DialogFooter>
                    <Button disabled>Save Mappings</Button>
                  </DialogFooter>
                </DialogContent>
              </Dialog>
            )}
          </div>
        </CardHeader>
        <CardContent>
          {!isMetaConnected ? (
            <div className="flex items-center gap-3 rounded-lg border border-dashed p-6 text-center justify-center">
              <Info className="h-5 w-5 text-muted-foreground shrink-0" />
              <p className="text-sm text-muted-foreground">
                Connect Meta Ads to configure campaign mappings.
              </p>
            </div>
          ) : mappings.length === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-8">
              No campaign-product mappings yet. Click &quot;Add Mapping&quot; to get started.
            </p>
          ) : (
            <div className="rounded-md border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Campaign</TableHead>
                    <TableHead>Product</TableHead>
                    <TableHead className="w-[80px]">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {Object.entries(groupedMappings).map(([campaignId, group]) =>
                    group.map((m, idx) => (
                      <TableRow key={m.id}>
                        <TableCell className="text-sm">
                          {idx === 0 ? (
                            <span className="font-medium">{m.campaignName}</span>
                          ) : (
                            <span className="text-muted-foreground pl-4">&mdash;</span>
                          )}
                        </TableCell>
                        <TableCell className="text-sm">{m.productTitle}</TableCell>
                        <TableCell>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-7 w-7 text-muted-foreground hover:text-destructive"
                            onClick={() => removeMapping(m.id)}
                          >
                            <X className="h-3.5 w-3.5" />
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
