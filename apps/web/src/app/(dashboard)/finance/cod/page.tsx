"use client";

import * as React from "react";
import { XCircle } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Skeleton } from "@/components/ui/skeleton";
import { KpiCard } from "@/components/common/kpi-card";
import { StatusBadge } from "@/components/common/status-badge";
import { EmptyState } from "@/components/common/empty-state";
import { formatCurrency, cn } from "@/lib/utils";
import { useCod } from "@/lib/hooks/use-finance";

// ---------------------------------------------------------------------------
// Loading skeleton
// ---------------------------------------------------------------------------

function CodLoadingSkeleton() {
  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-3">
        {Array.from({ length: 3 }).map((_, i) => (
          <Card key={i}>
            <CardContent className="pt-6">
              <Skeleton className="h-4 w-32 mb-2" />
              <Skeleton className="h-8 w-24" />
            </CardContent>
          </Card>
        ))}
      </div>
      <Card>
        <CardHeader>
          <Skeleton className="h-5 w-40" />
        </CardHeader>
        <CardContent>
          <Skeleton className="h-4 w-full mb-2" />
          <Skeleton className="h-4 w-full" />
        </CardContent>
      </Card>
      <div className="grid gap-4 sm:grid-cols-3">
        {Array.from({ length: 3 }).map((_, i) => (
          <Card key={i}>
            <CardContent className="pt-6">
              <Skeleton className="h-4 w-32 mb-2" />
              <Skeleton className="h-8 w-24" />
            </CardContent>
          </Card>
        ))}
      </div>
      <Card>
        <CardHeader>
          <Skeleton className="h-5 w-48" />
        </CardHeader>
        <CardContent>
          <div className="space-y-3">
            {Array.from({ length: 5 }).map((_, i) => (
              <Skeleton key={i} className="h-10 w-full" />
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export default function CodPage() {
  const { data, isLoading, isError, error } = useCod();

  if (isLoading) {
    return <CodLoadingSkeleton />;
  }

  if (isError) {
    return (
      <div className="flex flex-col items-center justify-center py-16 px-4 text-center">
        <div className="rounded-full bg-red-500/10 p-5 mb-4">
          <XCircle className="h-10 w-10 text-red-500" />
        </div>
        <h3 className="text-lg font-semibold">Failed to load COD data</h3>
        <p className="mt-1.5 text-sm text-muted-foreground max-w-sm leading-relaxed">
          {error instanceof Error ? error.message : "An unexpected error occurred. Please try again."}
        </p>
      </div>
    );
  }

  // Parse API response
  const cod = data?.cod ?? {};
  const returns = data?.returns ?? {};
  const outstandingList: any[] = data?.outstanding ?? [];

  const totalExpected = Number(cod.totalExpected) || 0;
  const totalCollected = Number(cod.totalCollected) || 0;
  const outstanding = Number(cod.outstanding) || 0;
  const collectionRate = totalExpected > 0 ? (totalCollected / totalExpected) * 100 : 0;

  const totalReturns = Number(returns.count) || 0;
  const refundAmount = Number(returns.amount) || 0;

  return (
    <div className="space-y-6">
      {/* COD KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-3">
        <KpiCard
          title="Total COD Expected"
          value={formatCurrency(totalExpected)}
        />
        <KpiCard
          title="Total Collected"
          value={formatCurrency(totalCollected)}
          trend="up"
        />
        <KpiCard
          title="Outstanding"
          value={formatCurrency(outstanding)}
          trend={outstanding > 0 ? "down" : "flat"}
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
                {formatCurrency(totalCollected)} collected
              </span>
              <span className="font-medium">
                {collectionRate.toFixed(1)}% collected
              </span>
            </div>
            <div className="h-4 w-full rounded-full bg-red-500/20 overflow-hidden">
              <div
                className="h-full rounded-full bg-green-500 transition-all"
                style={{ width: `${Math.min(collectionRate, 100)}%` }}
              />
            </div>
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span>
                Collected: {formatCurrency(totalCollected)}
              </span>
              <span>
                Outstanding: {formatCurrency(outstanding)}
              </span>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Returns KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-3">
        <KpiCard
          title="Total Returns"
          value={String(totalReturns)}
        />
        <KpiCard
          title="Refund Amount"
          value={formatCurrency(refundAmount)}
        />
        <KpiCard
          title="Return Rate"
          value={totalReturns > 0 ? `${totalReturns}` : "—"}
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
          {outstandingList.length === 0 ? (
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
                  {outstandingList.map((s) => {
                    const codAmount = Number(s.codAmount) || 0;
                    const codCollected = Number(s.codCollected) || 0;
                    const gap = codAmount - codCollected;
                    return (
                      <TableRow key={s.id}>
                        <TableCell className="font-mono text-sm">
                          {s.trackingNumber ?? "—"}
                        </TableCell>
                        <TableCell className="font-medium">
                          {s.orderId ?? "—"}
                        </TableCell>
                        <TableCell className="text-right">
                          {formatCurrency(codAmount)}
                        </TableCell>
                        <TableCell
                          className={cn(
                            "text-right font-medium",
                            "text-red-600 dark:text-red-400"
                          )}
                        >
                          {formatCurrency(gap)}
                        </TableCell>
                        <TableCell>
                          <StatusBadge status={s.status} />
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
