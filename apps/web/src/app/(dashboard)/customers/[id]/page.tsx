"use client";

import * as React from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { ArrowLeft, Mail, Phone, MapPin, CreditCard, Tag, X } from "lucide-react";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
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
import { mockCustomers, mockOrders, mockReturns } from "@/lib/mock-data";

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
// Return type badge
// ---------------------------------------------------------------------------

const returnTypeStyles: Record<string, string> = {
  return: "bg-orange-500/15 text-orange-700 dark:text-orange-400 border-transparent",
  exchange: "bg-blue-500/15 text-blue-700 dark:text-blue-400 border-transparent",
  refund: "bg-red-500/15 text-red-700 dark:text-red-400 border-transparent",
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

function formatFullDate(ts: string): string {
  return new Date(ts).toLocaleDateString("en-EG", {
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

// ---------------------------------------------------------------------------
// Page
// ---------------------------------------------------------------------------

export default function CustomerDetailPage() {
  const params = useParams();
  const router = useRouter();
  const customerId = params.id as string;

  const customer = mockCustomers.find((c) => c.id === customerId);

  // Notes state (local-only for mock)
  const [notes, setNotes] = React.useState(customer?.notes ?? "");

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

  // Get customer orders from mock data (match by name)
  const customerOrders = mockOrders.filter(
    (o) => o.customerName === customer.name
  );

  // Get customer returns from mock data (match by name)
  const customerReturns = mockReturns.filter(
    (r) => r.customerName === customer.name
  );

  // Compute total from orders
  const ordersTotalSpent = customerOrders.reduce(
    (sum, o) => sum + parseFloat(o.totalPrice),
    0
  );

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
              {customer.tags.map((tag) => (
                <Badge
                  key={tag}
                  variant="outline"
                  className={cn("text-xs", tagStyles[tag] || "")}
                >
                  {tag}
                </Badge>
              ))}
            </div>
            <span className="text-sm text-muted-foreground">
              Customer since {formatDate(customer.firstOrderDate)}
            </span>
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
              {customerOrders.length === 0 ? (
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
                      <TableHead className="hidden md:table-cell">Shipping</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {customerOrders.map((order) => (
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
                        <TableCell className="hidden md:table-cell">
                          {order.shipmentStatus ? (
                            <StatusBadge status={order.shipmentStatus} />
                          ) : (
                            <span className="text-muted-foreground">—</span>
                          )}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                  <TableFooter>
                    <TableRow>
                      <TableCell colSpan={2} className="font-medium">
                        {customerOrders.length} order
                        {customerOrders.length !== 1 ? "s" : ""}
                      </TableCell>
                      <TableCell className="text-right font-bold">
                        {formatCurrency(ordersTotalSpent)}
                      </TableCell>
                      <TableCell colSpan={3} className="hidden sm:table-cell" />
                    </TableRow>
                  </TableFooter>
                </Table>
              )}
            </CardContent>
          </Card>

          {/* Returns History Card */}
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Returns History</CardTitle>
            </CardHeader>
            <CardContent>
              {customerReturns.length === 0 ? (
                <p className="text-sm text-muted-foreground py-4 text-center">
                  No returns for this customer.
                </p>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Type</TableHead>
                      <TableHead>Reason</TableHead>
                      <TableHead className="hidden sm:table-cell">Items</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead className="text-right hidden sm:table-cell">Amount</TableHead>
                      <TableHead className="hidden md:table-cell">Date</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {customerReturns.map((ret) => (
                      <TableRow key={ret.id}>
                        <TableCell>
                          <Badge
                            variant="outline"
                            className={cn(
                              "text-xs capitalize",
                              returnTypeStyles[ret.type] || ""
                            )}
                          >
                            {ret.type}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-sm">
                          {ret.reason}
                        </TableCell>
                        <TableCell className="hidden sm:table-cell text-sm text-muted-foreground">
                          {ret.items.length} item
                          {ret.items.length !== 1 ? "s" : ""}
                        </TableCell>
                        <TableCell>
                          <StatusBadge status={ret.status} />
                        </TableCell>
                        <TableCell className="text-right hidden sm:table-cell">
                          {ret.refundAmount
                            ? formatCurrency(ret.refundAmount)
                            : "—"}
                        </TableCell>
                        <TableCell className="hidden md:table-cell text-sm text-muted-foreground">
                          {formatDate(ret.requestedAt)}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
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
              <div className="flex items-start gap-3">
                <Phone className="h-4 w-4 mt-0.5 text-muted-foreground shrink-0" />
                <CopyButton text={customer.phone} />
              </div>
              <Separator />
              <div className="flex items-start gap-3">
                <MapPin className="h-4 w-4 mt-0.5 text-muted-foreground shrink-0" />
                <div className="text-sm">
                  <p>{customer.address}</p>
                  <p className="text-muted-foreground">
                    {customer.zone}, {customer.city}
                  </p>
                </div>
              </div>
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
                  <p className="text-xs text-muted-foreground">
                    Preferred Payment
                  </p>
                  <p className="text-lg font-bold capitalize">
                    {customer.preferredPayment === "cod" ? "COD" : "Prepaid"}
                  </p>
                </div>
                <div className="col-span-2">
                  <p className="text-xs text-muted-foreground">Return Rate</p>
                  <p
                    className={cn(
                      "text-lg font-bold",
                      parseFloat(customer.returnRate) > 10
                        ? "text-red-600 dark:text-red-400"
                        : ""
                    )}
                  >
                    {customer.returnRate}%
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
                {customer.tags.map((tag) => (
                  <Badge
                    key={tag}
                    variant="outline"
                    className={cn("text-xs", tagStyles[tag] || "")}
                  >
                    {tag}
                  </Badge>
                ))}
                {customer.tags.length === 0 && (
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
