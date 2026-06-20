"use client";

import * as React from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft, Download, Package, Truck } from "lucide-react";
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
import { StatusBadge } from "@/components/common/status-badge";
import { CopyButton } from "@/components/common/copy-button";
import { EmptyState } from "@/components/common/empty-state";
import { ShippingTimeline } from "@/components/orders/shipping-timeline";
import { formatCurrency, formatRelativeDate, formatNovaOsId, cn } from "@/lib/utils";
import { mockOrders } from "@/lib/mock-data";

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

function marginColor(margin: number): string {
  if (margin >= 40) return "text-green-600 dark:text-green-400";
  if (margin >= 20) return "text-yellow-600 dark:text-yellow-400";
  return "text-red-600 dark:text-red-400";
}

// ---------------------------------------------------------------------------
// Page
// ---------------------------------------------------------------------------

export default function OrderDetailPage() {
  const params = useParams<{ id: string }>();
  const order = mockOrders.find((o) => o.id === params.id);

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
  const subtotal = parseFloat(order.subtotalPrice);
  const discounts = parseFloat(order.totalDiscounts);
  const shipping = parseFloat(order.totalShipping);
  const total = parseFloat(order.totalPrice);

  const totalCogs = order.lineItems.reduce(
    (acc, item) => acc + parseFloat(item.unitCogs) * item.quantity,
    0
  );
  const totalAdCost = order.lineItems.reduce(
    (acc, item) => acc + parseFloat(item.attributedAdCost) * item.quantity,
    0
  );
  const packagingCost = 15; // fixed per-order
  const bostaShipping = order.shippingRate ? parseFloat(order.shippingRate) : 0;
  const orderProfit = total - totalCogs - packagingCost - bostaShipping - totalAdCost;
  const orderProfitPct = total > 0 ? (orderProfit / total) * 100 : 0;

  // COD gap
  const codExpected = parseFloat(order.codAmount);
  const codCollected = parseFloat(order.codCollected);
  const codGap = codExpected - codCollected;

  // Timeline timestamps for shipping
  const shippingTimestamps = {
    pending: order.placedAt,
    picked_up: order.pickupDate ?? undefined,
    in_transit: order.shippedAt ?? undefined,
    delivered: order.deliveredAt ?? undefined,
  };

  // Activity log sorted most recent first
  const sortedActivity = [...order.activityLog].sort(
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
          {formatNovaOsId(order.novaOsNumber)}
        </h1>
        <div className="flex flex-wrap items-center gap-3">
          <span className="inline-flex items-center gap-1 text-sm text-muted-foreground">
            Shopify #{order.orderNumber}
            <CopyButton text={order.orderNumber} showText={false} />
          </span>
          {order.bostaTrackingNumber && (
            <span className="inline-flex items-center gap-1 text-sm text-muted-foreground">
              Bosta {order.bostaTrackingNumber}
              <CopyButton text={order.bostaTrackingNumber} showText={false} />
            </span>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <StatusBadge status={order.financialStatus} />
          {order.fulfillmentStatus && (
            <StatusBadge status={order.fulfillmentStatus} />
          )}
          {order.shipmentStatus && (
            <StatusBadge status={order.shipmentStatus} />
          )}
          <span className="text-sm text-muted-foreground">
            {formatRelativeDate(order.placedAt)} &middot; {formatFullDate(order.placedAt)}
          </span>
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
                      <TableHead>Variant</TableHead>
                      <TableHead className="font-mono text-xs">SKU</TableHead>
                      <TableHead className="text-center">Qty</TableHead>
                      <TableHead className="text-right">Price</TableHead>
                      <TableHead className="text-right">Total</TableHead>
                      <TableHead className="text-right">COGS</TableHead>
                      <TableHead className="text-right">Ad Cost</TableHead>
                      <TableHead className="text-right">Margin</TableHead>
                      <TableHead className="text-right">Net</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {order.lineItems.map((item) => {
                      const margin = parseFloat(item.grossMargin);
                      const net = parseFloat(item.netContribution);
                      return (
                        <TableRow key={item.id}>
                          <TableCell className="font-medium whitespace-nowrap">
                            {item.title}
                          </TableCell>
                          <TableCell className="text-muted-foreground text-xs whitespace-nowrap">
                            {item.variantTitle}
                          </TableCell>
                          <TableCell className="text-muted-foreground font-mono text-xs">
                            {item.sku}
                          </TableCell>
                          <TableCell className="text-center">
                            {item.quantity}
                          </TableCell>
                          <TableCell className="text-right whitespace-nowrap">
                            {formatCurrency(item.unitPrice)}
                          </TableCell>
                          <TableCell className="text-right whitespace-nowrap">
                            {formatCurrency(item.totalPrice)}
                          </TableCell>
                          <TableCell className="text-right whitespace-nowrap text-muted-foreground">
                            {formatCurrency(parseFloat(item.unitCogs) * item.quantity)}
                          </TableCell>
                          <TableCell className="text-right whitespace-nowrap text-muted-foreground">
                            {formatCurrency(parseFloat(item.attributedAdCost) * item.quantity)}
                          </TableCell>
                          <TableCell
                            className={cn(
                              "text-right font-medium whitespace-nowrap",
                              marginColor(margin)
                            )}
                          >
                            {margin.toFixed(1)}%
                          </TableCell>
                          <TableCell className="text-right font-medium whitespace-nowrap">
                            {formatCurrency(net)}
                          </TableCell>
                        </TableRow>
                      );
                    })}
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

                <div className="pt-3 pb-1 text-xs text-muted-foreground uppercase tracking-wider font-medium">
                  Costs
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground pl-2">COGS</span>
                  <span className="text-muted-foreground">
                    ({formatCurrency(totalCogs)})
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground pl-2">Packaging</span>
                  <span className="text-muted-foreground">
                    ({formatCurrency(packagingCost)})
                  </span>
                </div>
                {bostaShipping > 0 && (
                  <div className="flex justify-between">
                    <span className="text-muted-foreground pl-2">Bosta Shipping</span>
                    <span className="text-muted-foreground">
                      ({formatCurrency(bostaShipping)})
                    </span>
                  </div>
                )}
                <div className="flex justify-between">
                  <span className="text-muted-foreground pl-2">Attributed Ad Cost</span>
                  <span className="text-muted-foreground">
                    ({formatCurrency(totalAdCost)})
                  </span>
                </div>

                <Separator className="my-2" />

                <div
                  className={cn(
                    "flex justify-between font-bold text-base",
                    orderProfit >= 0
                      ? "text-green-600 dark:text-green-400"
                      : "text-red-600 dark:text-red-400"
                  )}
                >
                  <span>Order Profit</span>
                  <span>
                    {formatCurrency(orderProfit)} ({orderProfitPct.toFixed(1)}%)
                  </span>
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
              <p className="text-lg font-semibold">{order.customerName}</p>
              <div className="space-y-1.5">
                <CopyButton text={order.customerEmail} />
                <br />
                <CopyButton text={order.customerPhone} />
              </div>
              <Separator />
              <div className="text-sm text-muted-foreground space-y-0.5">
                <p>{order.customerAddress}</p>
                <p>
                  {order.customerCity}, {order.customerZone}
                </p>
              </div>
              <p className="text-xs text-muted-foreground">
                Total orders: 1 &middot; Lifetime: {formatCurrency(order.totalPrice)}
              </p>
            </CardContent>
          </Card>

          {/* Shipping Card */}
          {order.shipmentStatus && (
            <Card>
              <CardHeader>
                <CardTitle className="text-base flex items-center gap-2">
                  <Truck className="h-4 w-4" />
                  Shipping
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                {order.bostaTrackingNumber && (
                  <div className="space-y-1">
                    <p className="text-xs text-muted-foreground uppercase tracking-wider">
                      Tracking Number
                    </p>
                    <div className="flex items-center gap-1">
                      <span className="font-mono text-sm">
                        {order.bostaTrackingNumber}
                      </span>
                      <CopyButton
                        text={order.bostaTrackingNumber}
                        showText={false}
                      />
                    </div>
                  </div>
                )}

                {order.bostaDeliveryId && (
                  <div className="space-y-1">
                    <p className="text-xs text-muted-foreground uppercase tracking-wider">
                      Bosta Delivery ID
                    </p>
                    <p className="font-mono text-sm">{order.bostaDeliveryId}</p>
                  </div>
                )}

                <ShippingTimeline
                  status={
                    order.shipmentStatus as
                      | "pending"
                      | "picked_up"
                      | "in_transit"
                      | "delivered"
                      | "returned"
                  }
                  timestamps={shippingTimestamps}
                />

                {order.pickupDate && (
                  <div className="space-y-1">
                    <p className="text-xs text-muted-foreground uppercase tracking-wider">
                      Pickup Date
                    </p>
                    <p className="text-sm">{formatFullDate(order.pickupDate)}</p>
                  </div>
                )}

                <div className="space-y-1">
                  <p className="text-xs text-muted-foreground uppercase tracking-wider">
                    Delivery Attempts
                  </p>
                  <p className="text-sm font-medium">{order.deliveryAttempts}</p>
                </div>

                {order.shippingZone && (
                  <div className="space-y-1">
                    <p className="text-xs text-muted-foreground uppercase tracking-wider">
                      Zone &middot; Rate
                    </p>
                    <p className="text-sm">
                      {order.shippingZone}
                      {order.shippingRate && (
                        <> &middot; {formatCurrency(order.shippingRate)}</>
                      )}
                    </p>
                  </div>
                )}

                {order.receiverName && (
                  <div className="space-y-1">
                    <p className="text-xs text-muted-foreground uppercase tracking-wider">
                      Receiver
                    </p>
                    <p className="text-sm">{order.receiverName}</p>
                    {order.receiverPhone && (
                      <CopyButton text={order.receiverPhone} />
                    )}
                  </div>
                )}

                {order.deliveryAddress && (
                  <div className="space-y-1">
                    <p className="text-xs text-muted-foreground uppercase tracking-wider">
                      Delivery Address
                    </p>
                    <p className="text-sm text-muted-foreground">
                      {order.deliveryAddress}
                    </p>
                  </div>
                )}

                {/* COD section */}
                {codExpected > 0 && (
                  <>
                    <Separator />
                    <div className="space-y-1">
                      <p className="text-xs text-muted-foreground uppercase tracking-wider">
                        COD
                      </p>
                      <div className="grid grid-cols-3 gap-2 text-sm">
                        <div>
                          <p className="text-xs text-muted-foreground">Expected</p>
                          <p className="font-medium">{formatCurrency(codExpected)}</p>
                        </div>
                        <div>
                          <p className="text-xs text-muted-foreground">Collected</p>
                          <p className="font-medium">{formatCurrency(codCollected)}</p>
                        </div>
                        <div>
                          <p className="text-xs text-muted-foreground">Gap</p>
                          <p
                            className={cn(
                              "font-medium",
                              codGap > 0
                                ? "text-red-600 dark:text-red-400"
                                : "text-green-600 dark:text-green-400"
                            )}
                          >
                            {formatCurrency(codGap)}
                          </p>
                        </div>
                      </div>
                    </div>
                  </>
                )}

                {/* AWB download */}
                {order.awbPdfUrl && (
                  <>
                    <Separator />
                    <a
                      href={order.awbPdfUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-2 text-sm text-primary hover:underline"
                    >
                      <Download className="h-4 w-4" />
                      Download AWB PDF
                    </a>
                  </>
                )}
              </CardContent>
            </Card>
          )}

          {/* Refund Card */}
          {order.refundReason && (
            <Card className="border-red-500/20">
              <CardHeader>
                <CardTitle className="text-base text-red-600 dark:text-red-400">
                  Refund
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 text-sm">
                <div className="space-y-1">
                  <p className="text-xs text-muted-foreground uppercase tracking-wider">
                    Reason
                  </p>
                  <p>{order.refundReason}</p>
                </div>
                {order.refundAmount && (
                  <div className="space-y-1">
                    <p className="text-xs text-muted-foreground uppercase tracking-wider">
                      Amount
                    </p>
                    <p className="font-medium text-red-600 dark:text-red-400">
                      {formatCurrency(order.refundAmount)}
                    </p>
                  </div>
                )}
                {order.refundedAt && (
                  <div className="space-y-1">
                    <p className="text-xs text-muted-foreground uppercase tracking-wider">
                      Date
                    </p>
                    <p>{formatFullDate(order.refundedAt)}</p>
                  </div>
                )}
              </CardContent>
            </Card>
          )}
        </div>
      </div>

      {/* ----------------------------------------------------------------- */}
      {/* Activity Log (full width)                                          */}
      {/* ----------------------------------------------------------------- */}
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
              <span className="h-2 w-2 rounded-full bg-blue-500" /> Bosta
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-2 w-2 rounded-full bg-indigo-500" /> Nova OS
            </span>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
