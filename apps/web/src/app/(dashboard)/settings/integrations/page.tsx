"use client";

import * as React from "react";
import { Store, Truck, BarChart3, ChevronDown, ChevronUp } from "lucide-react";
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
import { formatCurrency } from "@/lib/utils";

/* ---------- mock data ---------- */

interface IntegrationState {
  status: IntegrationStatus;
  details?: string;
  lastSync?: string;
}

const mockShippingZones = [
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
                      {mockShippingZones.map((zone) => (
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
    </div>
  );
}
