"use client";

import * as React from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { ArrowLeft, Mail, Phone, Tag } from "lucide-react";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  TableFooter,
} from "@/components/ui/table";
import { StatusBadge } from "@/components/common/status-badge";
import { CopyButton } from "@/components/common/copy-button";
import { EmptyState } from "@/components/common/empty-state";
import { formatCurrency, formatNovaOsId, cn } from "@/lib/utils";
import { useCustomer } from "@/lib/hooks/use-customers";

// ---------------------------------------------------------------------------
// Tag styling
// ---------------------------------------------------------------------------

const tagStyles: Record<string, string> = {
  VIP: "bg-yellow-500/15 text-yellow-700 dark:text-yellow-400 border-transparent",
  Repeat: "bg-blue-500/15 text-blue-700 dark:text-blue-400 border-transparent",
  "High Value": "bg-green-500/15 text-green-700 dark:text-green-400 border-transparent",
  New: "bg-muted text-muted-foreground border-transparent",
};

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function formatDate(ts: string): string {
  return new Date(ts).toLocaleDateString("en-EG", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

// ---------------------------------------------------------------------------
// Loading skeleton
// ---------------------------------------------------------------------------

function DetailSkeleton() {
  return (
    <div className="space-y-6">
      <Button variant="ghost" size="sm" asChild>
        <Link href="/customers">
          <ArrowLeft className="mr-2 h-4 w-4" />
          Back to Customers
        </Link>
      </Button>

      <div className="space-y-2">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-4 w-64" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
        <div className="lg:col-span-3 space-y-6">
          <Card>
            <CardHeader>
              <Skeleton className="h-5 w-32" />
            </CardHeader>
            <CardContent className="space-y-3">
              {Array.from({ length: 4 }).map((_, i) => (
                <Skeleton key={i} className="h-10 w-full" />
              ))}
            </CardContent>
          </Card>
        </div>
        <div className="lg:col-span-2 space-y-6">
          <Card>
            <CardHeader>
              <Skeleton className="h-5 w-20" />
            </CardHeader>
            <CardContent className="space-y-3">
              <Skeleton className="h-4 w-48" />
              <Skeleton className="h-4 w-36" />
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <Skeleton className="h-5 w-24" />
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-2 gap-4">
                {Array.from({ length: 4 }).map((_, i) => (
                  <div key={i}>
                    <Skeleton className="h-3 w-20 mb-1" />
                    <Skeleton className="h-6 w-16" />
                  </div>
                ))}
              </div>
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

export default function CustomerDetailPage() {
  const params = useParams();
  const router = useRouter();
  const email = decodeURIComponent(params.id as string);

  const { data: customer, isLoading, error } = useCustomer(email);

  // Notes state (local-only)
  const [notes, setNotes] = React.useState("");

  // Derive tags from data
  const tags = React.useMemo(() => {
    if (!customer) return [];
    if (customer.tags && customer.tags.length > 0) return customer.tags;
    // Derive basic tags from order data
    const derived: string[] = [];
    if (customer.totalOrders > 1) derived.push("Repeat");
    else derived.push("New");
    if (parseFloat(customer.totalSpent || "0") > 5000) derived.push("High Value");
    return derived;
  }, [customer]);

  // Compute orders total from the orders array
  const orders = customer?.orders ?? [];
  const ordersTotalSpent = React.useMemo(
    () => orders.reduce((sum: number, o: any) => sum + parseFloat(o.totalPrice || "0"), 0),
    [orders]
  );

  if (isLoading) {
    return <DetailSkeleton />;
  }

  if (error) {
    return (
      <div className="space-y-6">
        <Button variant="ghost" size="sm" asChild>
          <Link href="/customers">
            <ArrowLeft className="mr-2 h-4 w-4" />
            Back to Customers
          </Link>
        </Button>
        <EmptyState
          title="Failed to load customer"
          description={error.message || "Could not connect to the API. Is the backend running?"}
        />
      </div>
    );
  }

  if (!customer) {
    return (
      <div className="space-y-6">
        <Button variant="ghost" size="sm" asChild>
          <Link href="/customers">
            <ArrowLeft className="mr-2 h-4 w-4" />
            Back to Customers
          </Link>
        </Button>
        <EmptyState
          title="Customer not found"
          description="This customer doesn't exist or has been removed."
        />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Back button */}
      <Button variant="ghost" size="sm" asChild>
        <Link href="/customers">
          <ArrowLeft className="mr-2 h-4 w-4" />
          Back to Customers
        </Link>
      </Button>

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">
            {customer.name}
          </h1>
          <div className="flex items-center gap-2 mt-1">
            <div className="flex flex-wrap gap-1">
              {tags.map((tag: string) => (
                <Badge
                  key={tag}
                  variant="outline"
                  className={cn("text-xs", tagStyles[tag] || "")}
                >
                  {tag}
                </Badge>
              ))}
            </div>
            {customer.firstOrderDate && (
              <span className="text-sm text-muted-foreground">
                Customer since {formatDate(customer.firstOrderDate)}
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Two-column layout */}
      <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
        {/* Left column — 60% */}
        <div className="lg:col-span-3 space-y-6">
          {/* Order History Card */}
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Order History</CardTitle>
            </CardHeader>
            <CardContent>
              {orders.length === 0 ? (
                <p className="text-sm text-muted-foreground py-4 text-center">
                  No orders found for this customer.
                </p>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Nova OS ID</TableHead>
                      <TableHead>Date</TableHead>
                      <TableHead className="text-right">Total</TableHead>
                      <TableHead className="hidden sm:table-cell">Payment</TableHead>
                      <TableHead className="hidden md:table-cell">Fulfillment</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {orders.map((order: any) => (
                      <TableRow
                        key={order.id}
                        className="cursor-pointer"
                        onClick={() => router.push(`/orders/${order.id}`)}
                      >
                        <TableCell className="font-medium">
                          {formatNovaOsId(order.novaOsNumber)}
                        </TableCell>
                        <TableCell className="text-muted-foreground text-sm">
                          {formatDate(order.placedAt)}
                        </TableCell>
                        <TableCell className="text-right font-medium">
                          {formatCurrency(order.totalPrice)}
                        </TableCell>
                        <TableCell className="hidden sm:table-cell">
                          <StatusBadge status={order.financialStatus} />
                        </TableCell>
                        <TableCell className="hidden md:table-cell">
                          <StatusBadge
                            status={order.fulfillmentStatus || "unfulfilled"}
                          />
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                  <TableFooter>
                    <TableRow>
                      <TableCell colSpan={2} className="font-medium">
                        {orders.length} order
                        {orders.length !== 1 ? "s" : ""}
                      </TableCell>
                      <TableCell className="text-right font-bold">
                        {formatCurrency(ordersTotalSpent)}
                      </TableCell>
                      <TableCell colSpan={2} className="hidden sm:table-cell" />
                    </TableRow>
                  </TableFooter>
                </Table>
              )}
            </CardContent>
          </Card>

          {/* Returns History Card — no returns data from API */}
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Returns History</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-sm text-muted-foreground py-4 text-center">
                No returns data available.
              </p>
            </CardContent>
          </Card>
        </div>

        {/* Right column — 40% */}
        <div className="lg:col-span-2 space-y-6">
          {/* Contact Card */}
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Contact</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="flex items-start gap-3">
                <Mail className="h-4 w-4 mt-0.5 text-muted-foreground shrink-0" />
                <CopyButton text={customer.email} />
              </div>
              {customer.phone && (
                <div className="flex items-start gap-3">
                  <Phone className="h-4 w-4 mt-0.5 text-muted-foreground shrink-0" />
                  <CopyButton text={customer.phone} />
                </div>
              )}
            </CardContent>
          </Card>

          {/* Stats Card */}
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Statistics</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <p className="text-xs text-muted-foreground">Total Orders</p>
                  <p className="text-lg font-bold">{customer.totalOrders}</p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Total Spent</p>
                  <p className="text-lg font-bold">
                    {formatCurrency(customer.totalSpent)}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Avg Order Value</p>
                  <p className="text-lg font-bold">
                    {formatCurrency(customer.avgOrderValue)}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Last Order</p>
                  <p className="text-lg font-bold">
                    {customer.lastOrderDate
                      ? formatDate(customer.lastOrderDate)
                      : "—"}
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Notes Card */}
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Notes</CardTitle>
            </CardHeader>
            <CardContent>
              <textarea
                className="w-full min-h-[100px] rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 resize-y"
                placeholder="Add internal notes about this customer..."
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
              />
              <p className="text-xs text-muted-foreground mt-1">
                Notes are only visible to team members.
              </p>
            </CardContent>
          </Card>

          {/* Tags Card */}
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Tags</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex flex-wrap gap-2">
                {tags.map((tag: string) => (
                  <Badge
                    key={tag}
                    variant="outline"
                    className={cn("text-xs", tagStyles[tag] || "")}
                  >
                    {tag}
                  </Badge>
                ))}
                {tags.length === 0 && (
                  <p className="text-sm text-muted-foreground">
                    No tags assigned.
                  </p>
                )}
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
