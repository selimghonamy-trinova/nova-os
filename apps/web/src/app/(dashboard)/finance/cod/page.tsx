"use client";

import * as React from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { KpiCard } from "@/components/common/kpi-card";
import { StatusBadge } from "@/components/common/status-badge";
import { formatCurrency, cn } from "@/lib/utils";
import { mockShipments } from "@/lib/mock-data";

export default function CodPage() {
  // Compute COD metrics from shipment data
  const codMetrics = React.useMemo(() => {
    const codShipments = mockShipments.filter(
      (s) => s.collectionMethod === "cod" && parseFloat(s.collectionAmount) > 0
    );
    const totalExpected = codShipments.reduce(
      (sum, s) => sum + parseFloat(s.collectionAmount),
      0
    );
    const totalCollected = codShipments
      .filter((s) => s.paymentStatus === "paid")
      .reduce((sum, s) => sum + parseFloat(s.collectionAmount), 0);
    const outstanding = totalExpected - totalCollected;
    const collectionRate =
      totalExpected > 0 ? (totalCollected / totalExpected) * 100 : 0;

    // Outstanding shipments (not yet paid)
    const outstandingShipments = codShipments
      .filter((s) => s.paymentStatus !== "paid")
      .map((s) => ({
        ...s,
        gap: parseFloat(s.collectionAmount),
      }))
      .sort((a, b) => b.gap - a.gap);

    // Returns data
    const returnedShipments = mockShipments.filter(
      (s) =>
        s.statusCategory === "returns_on_way" ||
        s.statusCategory === "rejected_returns" ||
        s.type === "return"
    );
    const totalReturns = returnedShipments.length;
    const refundAmount = returnedShipments.reduce(
      (sum, s) => sum + parseFloat(s.collectionAmount),
      0
    );
    const returnRate =
      mockShipments.length > 0
        ? (totalReturns / mockShipments.length) * 100
        : 0;

    return {
      totalExpected,
      totalCollected,
      outstanding,
      collectionRate,
      outstandingShipments,
      totalReturns,
      refundAmount,
      returnRate,
    };
  }, []);

  return (
    <div className="space-y-6">
      {/* COD KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-3">
        <KpiCard
          title="Total COD Expected"
          value={formatCurrency(codMetrics.totalExpected)}
        />
        <KpiCard
          title="Total Collected"
          value={formatCurrency(codMetrics.totalCollected)}
          trend="up"
        />
        <KpiCard
          title="Outstanding"
          value={formatCurrency(codMetrics.outstanding)}
          trend="down"
        />
      </div>

      {/* Collection Progress Bar */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Collection Progress</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-2">
            <div className="flex items-center justify-between text-sm">
              <span className="text-muted-foreground">
                {formatCurrency(codMetrics.totalCollected)} collected
              </span>
              <span className="font-medium">
                {codMetrics.collectionRate.toFixed(1)}% collected
              </span>
            </div>
            <div className="h-4 w-full rounded-full bg-red-500/20 overflow-hidden">
              <div
                className="h-full rounded-full bg-green-500 transition-all"
                style={{ width: `${codMetrics.collectionRate}%` }}
              />
            </div>
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span>
                Collected: {formatCurrency(codMetrics.totalCollected)}
              </span>
              <span>
                Outstanding: {formatCurrency(codMetrics.outstanding)}
              </span>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Returns KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-3">
        <KpiCard
          title="Total Returns"
          value={String(codMetrics.totalReturns)}
        />
        <KpiCard
          title="Refund Amount"
          value={formatCurrency(codMetrics.refundAmount)}
        />
        <KpiCard
          title="Return Rate"
          value={`${codMetrics.returnRate.toFixed(1)}%`}
        />
      </div>

      {/* Outstanding Shipments Table */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">
            Outstanding COD Shipments
          </CardTitle>
        </CardHeader>
        <CardContent>
          {codMetrics.outstandingShipments.length === 0 ? (
            <p className="text-sm text-muted-foreground py-4 text-center">
              All COD payments have been collected.
            </p>
          ) : (
            <div className="rounded-md border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Tracking #</TableHead>
                    <TableHead>Order #</TableHead>
                    <TableHead className="text-right">Expected</TableHead>
                    <TableHead className="text-right">Outstanding</TableHead>
                    <TableHead>Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {codMetrics.outstandingShipments.map((s) => (
                    <TableRow key={s.id}>
                      <TableCell className="font-mono text-sm">
                        {s.trackingNumber}
                      </TableCell>
                      <TableCell className="font-medium">
                        {s.shopifyOrderNumber}
                      </TableCell>
                      <TableCell className="text-right">
                        {formatCurrency(s.collectionAmount)}
                      </TableCell>
                      <TableCell
                        className={cn(
                          "text-right font-medium",
                          "text-red-600 dark:text-red-400"
                        )}
                      >
                        {formatCurrency(s.gap)}
                      </TableCell>
                      <TableCell>
                        <StatusBadge status={s.status} />
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
