"use client";

import * as React from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft, Package, Truck } from "lucide-react";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Skeleton } from "@/components/ui/skeleton";
import { StatusBadge } from "@/components/common/status-badge";
import { CopyButton } from "@/components/common/copy-button";
import { EmptyState } from "@/components/common/empty-state";
import { formatCurrency, formatRelativeDate, formatNovaOsId, cn } from "@/lib/utils";
import { useOrder } from "@/lib/hooks/use-orders";

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function formatFullDate(ts: string): string {
  const d = new Date(ts);
  return d.toLocaleDateString("en-EG", {
    weekday: "short",
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

function formatDateTime(ts: string): string {
  const d = new Date(ts);
  return (
    d.toLocaleDateString("en-EG", {
      month: "short",
      day: "numeric",
    }) +
    " " +
    d.toLocaleTimeString("en-EG", {
      hour: "2-digit",
      minute: "2-digit",
      hour12: true,
    })
  );
}

// ---------------------------------------------------------------------------
// Loading skeleton
// ---------------------------------------------------------------------------

function OrderDetailSkeleton() {
  return (
    <div className="space-y-6">
      <Skeleton className="h-8 w-32" />
      <div className="space-y-3">
        <Skeleton className="h-9 w-48" />
        <Skeleton className="h-5 w-64" />
        <div className="flex gap-2">
          <Skeleton className="h-6 w-20" />
          <Skeleton className="h-6 w-20" />
          <Skeleton className="h-5 w-32" />
        </div>
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-[65%_35%] gap-6">
        <div className="space-y-6">
          <Card>
            <CardHeader><Skeleton className="h-5 w-24" /></CardHeader>
            <CardContent>
              {Array.from({ length: 3 }).map((_, i) => (
                <div key={i} className="flex gap-4 mb-3">
                  <Skeleton className="h-4 w-40" />
                  <Skeleton className="h-4 w-16" />
                  <Skeleton className="h-4 w-12" />
                  <Skeleton className="h-4 w-20" />
                  <Skeleton className="h-4 w-20" />
                </div>
              ))}
            </CardContent>
          </Card>
          <Card>
            <CardHeader><Skeleton className="h-5 w-36" /></CardHeader>
            <CardContent>
              {Array.from({ length: 4 }).map((_, i) => (
                <div key={i} className="flex justify-between mb-2">
                  <Skeleton className="h-4 w-24" />
                  <Skeleton className="h-4 w-20" />
                </div>
              ))}
            </CardContent>
          </Card>
        </div>
        <div className="space-y-6">
          <Card>
            <CardHeader><Skeleton className="h-5 w-20" /></CardHeader>
            <CardContent>
              <Skeleton className="h-5 w-40 mb-2" />
              <Skeleton className="h-4 w-48 mb-1" />
              <Skeleton className="h-4 w-36" />
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Page
// ---------------------------------------------------------------------------

export default function OrderDetailPage() {
  const params = useParams<{ id: string }>();
  const { data: order, isLoading, error } = useOrder(params.id);

  // Loading state
  if (isLoading) {
    return <OrderDetailSkeleton />;
  }

  // Error state
  if (error) {
    return (
      <div className="space-y-4">
        <Link href="/orders">
          <Button variant="ghost" size="sm">
            <ArrowLeft className="h-4 w-4 mr-2" />
            Back to Orders
          </Button>
        </Link>
        <EmptyState
          title="Failed to load order"
          description={error.message || "Something went wrong. Please try again."}
        />
      </div>
    );
  }

  // Not found
  if (!order) {
    return (
      <div className="space-y-4">
        <Link href="/orders">
          <Button variant="ghost" size="sm">
            <ArrowLeft className="h-4 w-4 mr-2" />
            Back to Orders
          </Button>
        </Link>
        <EmptyState title="Order not found" description="This order does not exist." />
      </div>
    );
  }

  // Computed financial values
  const subtotal = Number(order.subtotalPrice) || 0;
  const discounts = Number(order.totalDiscounts) || 0;
  const shipping = Number(order.totalShipping) || 0;
  const total = Number(order.totalPrice) || 0;

  // Derive minimal activity from available data
  const activityEvents: { id: string; description: string; timestamp: string; source: string }[] = [];

  if (order.placedAt) {
    activityEvents.push({
      id: "created",
      description: "Order placed",
      timestamp: order.placedAt,
      source: "shopify",
    });
  }

  if (order.fulfillmentStatus === "fulfilled" && order.placedAt) {
    activityEvents.push({
      id: "fulfilled",
      description: "Order fulfilled",
      timestamp: order.placedAt, // best available timestamp
      source: "nova_os",
    });
  }

  // Sort most recent first
  const sortedActivity = [...activityEvents].sort(
    (a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
  );

  const sourceColors: Record<string, string> = {
    shopify: "bg-green-500",
    bosta: "bg-blue-500",
    nova_os: "bg-indigo-500",
  };

  return (
    <div className="space-y-6">
      {/* Back button */}
      <Link href="/orders">
        <Button variant="ghost" size="sm">
          <ArrowLeft className="h-4 w-4 mr-2" />
          Back to Orders
        </Button>
      </Link>

      {/* ----------------------------------------------------------------- */}
      {/* Header                                                             */}
      {/* ----------------------------------------------------------------- */}
      <div className="space-y-3">
        <h1 className="text-3xl font-bold tracking-tight">
          {order.novaOsNumber ? formatNovaOsId(Number(order.novaOsNumber)) : `Order ${order.id}`}
        </h1>
        <div className="flex flex-wrap items-center gap-3">
          {order.orderNumber && (
            <span className="inline-flex items-center gap-1 text-sm text-muted-foreground">
              Shopify #{order.orderNumber}
              <CopyButton text={String(order.orderNumber)} showText={false} />
            </span>
          )}
          {order.shopifyOrderId && (
            <span className="inline-flex items-center gap-1 text-sm text-muted-foreground">
              Shopify ID {order.shopifyOrderId}
              <CopyButton text={String(order.shopifyOrderId)} showText={false} />
            </span>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {order.financialStatus && <StatusBadge status={order.financialStatus} />}
          {order.fulfillmentStatus && <StatusBadge status={order.fulfillmentStatus} />}
          {order.placedAt && (
            <span className="text-sm text-muted-foreground">
              {formatRelativeDate(order.placedAt)} &middot; {formatFullDate(order.placedAt)}
            </span>
          )}
        </div>
      </div>

      {/* ----------------------------------------------------------------- */}
      {/* Two-column layout                                                  */}
      {/* ----------------------------------------------------------------- */}
      <div className="grid grid-cols-1 lg:grid-cols-[65%_35%] gap-6">
        {/* ============================================================= */}
        {/* LEFT COLUMN                                                    */}
        {/* ============================================================= */}
        <div className="space-y-6">
          {/* Line Items Card */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base flex items-center gap-2">
                <Package className="h-4 w-4" />
                Line Items
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="rounded-md border overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Product</TableHead>
                      <TableHead className="font-mono text-xs">SKU</TableHead>
                      <TableHead className="text-center">Qty</TableHead>
                      <TableHead className="text-right">Unit Price</TableHead>
                      <TableHead className="text-right">Total</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {order.lineItems?.length > 0 ? (
                      order.lineItems.map((item: any) => (
                        <TableRow key={item.id}>
                          <TableCell className="font-medium whitespace-nowrap">
                            {item.title}
                          </TableCell>
                          <TableCell className="text-muted-foreground font-mono text-xs">
                            {item.sku || <span className="text-muted-foreground">&mdash;</span>}
                          </TableCell>
                          <TableCell className="text-center">
                            {Number(item.quantity)}
                          </TableCell>
                          <TableCell className="text-right whitespace-nowrap">
                            {formatCurrency(Number(item.unitPrice))}
                          </TableCell>
                          <TableCell className="text-right whitespace-nowrap">
                            {formatCurrency(Number(item.totalPrice))}
                          </TableCell>
                        </TableRow>
                      ))
                    ) : (
                      <TableRow>
                        <TableCell colSpan={5} className="text-center text-muted-foreground py-6">
                          No line items
                        </TableCell>
                      </TableRow>
                    )}
                  </TableBody>
                </Table>
              </div>
            </CardContent>
          </Card>

          {/* Financial Summary Card */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Financial Summary</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-1 text-sm">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Subtotal</span>
                  <span>{formatCurrency(subtotal)}</span>
                </div>
                {discounts > 0 && (
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Discounts</span>
                    <span className="text-red-600 dark:text-red-400">
                      ({formatCurrency(discounts)})
                    </span>
                  </div>
                )}
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Shipping charged</span>
                  <span>{formatCurrency(shipping)}</span>
                </div>

                <Separator className="my-2" />

                <div className="flex justify-between font-semibold text-base">
                  <span>Order Total</span>
                  <span>{formatCurrency(total)}</span>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* ============================================================= */}
        {/* RIGHT COLUMN                                                   */}
        {/* ============================================================= */}
        <div className="space-y-6">
          {/* Customer Card */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Customer</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <p className="text-lg font-semibold">
                {order.customerName || <span className="text-muted-foreground">&mdash;</span>}
              </p>
              <div className="space-y-1.5">
                {order.customerEmail && <CopyButton text={order.customerEmail} />}
                {order.customerEmail && order.customerPhone && <br />}
                {order.customerPhone && <CopyButton text={order.customerPhone} />}
              </div>
              {!order.customerEmail && !order.customerPhone && (
                <p className="text-sm text-muted-foreground">No contact info available</p>
              )}
            </CardContent>
          </Card>

          {/* Fulfillment Card */}
          {order.fulfillmentStatus && (
            <Card>
              <CardHeader>
                <CardTitle className="text-base flex items-center gap-2">
                  <Truck className="h-4 w-4" />
                  Fulfillment
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="space-y-1">
                  <p className="text-xs text-muted-foreground uppercase tracking-wider">
                    Status
                  </p>
                  <StatusBadge status={order.fulfillmentStatus} />
                </div>
              </CardContent>
            </Card>
          )}
        </div>
      </div>

      {/* ----------------------------------------------------------------- */}
      {/* Activity Log (full width)                                          */}
      {/* ----------------------------------------------------------------- */}
      {sortedActivity.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Activity Log</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-0">
              {sortedActivity.map((event, idx) => (
                <div key={event.id} className="flex gap-3">
                  {/* Timeline column */}
                  <div className="flex flex-col items-center">
                    <div
                      className={cn(
                        "h-3 w-3 rounded-full shrink-0 mt-1.5",
                        sourceColors[event.source] ?? "bg-gray-400"
                      )}
                    />
                    {idx < sortedActivity.length - 1 && (
                      <div className="w-0.5 flex-1 min-h-[20px] bg-border" />
                    )}
                  </div>
                  {/* Content */}
                  <div className="pb-4">
                    <p className="text-sm">{event.description}</p>
                    <p className="text-xs text-muted-foreground">
                      {formatDateTime(event.timestamp)} &middot;{" "}
                      <span className="capitalize">
                        {event.source.replace("_", " ")}
                      </span>
                    </p>
                  </div>
                </div>
              ))}
            </div>
            {/* Legend */}
            <div className="flex gap-4 mt-4 pt-3 border-t text-xs text-muted-foreground">
              <span className="inline-flex items-center gap-1">
                <span className="h-2 w-2 rounded-full bg-green-500" /> Shopify
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="h-2 w-2 rounded-full bg-indigo-500" /> Nova OS
              </span>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
