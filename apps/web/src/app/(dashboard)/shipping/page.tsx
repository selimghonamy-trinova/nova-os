"use client";

import * as React from "react";
import { Search, Copy, Check, X } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { StatusBadge } from "@/components/common/status-badge";
import { EmptyState } from "@/components/common/empty-state";
import { AwbPrintDialog } from "@/components/shipping/awb-print-dialog";
import { PickupForm } from "@/components/shipping/pickup-form";
import { formatCurrency, formatRelativeDate } from "@/lib/utils";
import { mockShipments, type MockShipment } from "@/lib/mock-data";

const STATUS_TABS = ["all", "pending", "picked_up", "in_transit", "delivered", "returned"] as const;

const TAB_LABELS: Record<string, string> = {
  all: "All",
  pending: "Pending",
  picked_up: "Picked Up",
  in_transit: "In Transit",
  delivered: "Delivered",
  returned: "Returned",
};

function CopyButton({ text }: { text: string }) {
  const [copied, setCopied] = React.useState(false);

  function handleCopy() {
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  }

  return (
    <button
      onClick={(e) => {
        e.stopPropagation();
        handleCopy();
      }}
      className="ml-1.5 inline-flex items-center text-muted-foreground hover:text-foreground transition-colors"
      title="Copy tracking number"
    >
      {copied ? (
        <Check className="h-3.5 w-3.5 text-green-500" />
      ) : (
        <Copy className="h-3.5 w-3.5" />
      )}
    </button>
  );
}

export default function ShippingPage() {
  const [search, setSearch] = React.useState("");
  const [activeTab, setActiveTab] = React.useState<string>("all");

  // Count per status
  const counts = React.useMemo(() => {
    const c: Record<string, number> = { all: mockShipments.length };
    for (const s of mockShipments) {
      c[s.status] = (c[s.status] || 0) + 1;
    }
    return c;
  }, []);

  // Filter
  const filtered = React.useMemo(() => {
    let result = [...mockShipments];

    if (search) {
      const q = search.toLowerCase();
      result = result.filter(
        (s) =>
          s.trackingNumber.toLowerCase().includes(q) ||
          s.orderNumber.includes(q)
      );
    }

    if (activeTab !== "all") {
      result = result.filter((s) => s.status === activeTab);
    }

    result.sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );

    return result;
  }, [search, activeTab]);

  const hasFilters = search !== "" || activeTab !== "all";

  function clearFilters() {
    setSearch("");
    setActiveTab("all");
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <h1 className="text-2xl font-bold tracking-tight">Shipping</h1>
        <div className="flex items-center gap-2">
          <AwbPrintDialog shipments={mockShipments} />
          <PickupForm />
        </div>
      </div>

      {/* Search + Status Tabs */}
      <div className="space-y-4">
        <div className="relative max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search by tracking # or order #..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {STATUS_TABS.map((tab) => (
            <Button
              key={tab}
              variant={activeTab === tab ? "default" : "outline"}
              size="sm"
              onClick={() => setActiveTab(tab)}
              className="gap-1.5"
            >
              {TAB_LABELS[tab]}
              <Badge
                variant="secondary"
                className={
                  activeTab === tab
                    ? "bg-primary-foreground/20 text-primary-foreground"
                    : ""
                }
              >
                {counts[tab] || 0}
              </Badge>
            </Button>
          ))}

          {hasFilters && (
            <Button variant="ghost" size="sm" onClick={clearFilters}>
              <X className="h-4 w-4 mr-1" />
              Clear
            </Button>
          )}
        </div>
      </div>

      {/* Table */}
      {filtered.length === 0 ? (
        <EmptyState
          title="No shipments found"
          description="Try adjusting your search or filter to find what you're looking for."
          action={hasFilters ? { label: "Clear filters", onClick: clearFilters } : undefined}
        />
      ) : (
        <div className="rounded-md border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Tracking #</TableHead>
                <TableHead>Order</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">COD</TableHead>
                <TableHead className="text-right">COD Collected</TableHead>
                <TableHead>Shipped</TableHead>
                <TableHead>Delivered</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.map((shipment) => {
                const codNum = parseFloat(shipment.codAmount);
                const collectedNum = parseFloat(shipment.codCollected);
                const fullyCollected = codNum > 0 && collectedNum >= codNum;

                return (
                  <TableRow key={shipment.id}>
                    <TableCell className="font-mono text-sm">
                      <span className="flex items-center">
                        {shipment.trackingNumber}
                        <CopyButton text={shipment.trackingNumber} />
                      </span>
                    </TableCell>
                    <TableCell className="font-medium">#{shipment.orderNumber}</TableCell>
                    <TableCell>
                      <StatusBadge status={shipment.status} />
                    </TableCell>
                    <TableCell className="text-right">
                      {codNum > 0 ? formatCurrency(codNum) : (
                        <span className="text-muted-foreground">-</span>
                      )}
                    </TableCell>
                    <TableCell className="text-right">
                      {codNum > 0 ? (
                        <span className="flex items-center justify-end gap-1.5">
                          {fullyCollected ? (
                            <Check className="h-4 w-4 text-green-500" />
                          ) : (
                            formatCurrency(collectedNum)
                          )}
                        </span>
                      ) : (
                        <span className="text-muted-foreground">-</span>
                      )}
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      {shipment.shippedAt ? formatRelativeDate(shipment.shippedAt) : "-"}
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      {shipment.deliveredAt ? formatRelativeDate(shipment.deliveredAt) : "-"}
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      )}
    </div>
  );
}
