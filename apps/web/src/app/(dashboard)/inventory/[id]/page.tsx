"use client";

import * as React from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft, ChevronDown, ChevronRight, Plus } from "lucide-react";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { StatusBadge } from "@/components/common/status-badge";
import { EmptyState } from "@/components/common/empty-state";
import { CostInputForm } from "@/components/inventory/cost-input-form";
import { formatCurrency } from "@/lib/utils";
import { cn } from "@/lib/utils";
import { mockProducts, type MockVariant } from "@/lib/mock-data";

function stockColor(qty: number): string {
  if (qty === 0) return "text-red-600 dark:text-red-400";
  if (qty <= 10) return "text-yellow-600 dark:text-yellow-400";
  return "text-green-600 dark:text-green-400";
}

function stockBg(qty: number): string {
  if (qty === 0) return "bg-red-500/15";
  if (qty <= 10) return "bg-yellow-500/15";
  return "bg-green-500/15";
}

type CostEntry = {
  unitCost: string;
  shippingCost: string;
  packagingCost: string;
  effectiveDate: string;
};

export default function ProductDetailPage() {
  const params = useParams<{ id: string }>();
  const product = mockProducts.find((p) => p.id === params.id);

  const [expandedVariants, setExpandedVariants] = React.useState<Set<string>>(
    new Set()
  );
  const [addingCostFor, setAddingCostFor] = React.useState<string | null>(null);
  const [localCosts, setLocalCosts] = React.useState<
    Record<string, CostEntry[]>
  >({});

  function toggleVariant(variantId: string) {
    setExpandedVariants((prev) => {
      const next = new Set(prev);
      if (next.has(variantId)) {
        next.delete(variantId);
      } else {
        next.add(variantId);
      }
      return next;
    });
  }

  function getVariantCosts(variant: MockVariant): CostEntry[] {
    const base = variant.costInputs || [];
    const extra = localCosts[variant.id] || [];
    return [...base, ...extra];
  }

  function handleSaveCost(variantId: string, entry: CostEntry) {
    setLocalCosts((prev) => ({
      ...prev,
      [variantId]: [...(prev[variantId] || []), entry],
    }));
    setAddingCostFor(null);
  }

  if (!product) {
    return (
      <div className="space-y-4">
        <Link href="/inventory">
          <Button variant="ghost" size="sm">
            <ArrowLeft className="h-4 w-4 mr-2" />
            Back to Inventory
          </Button>
        </Link>
        <EmptyState
          title="Product not found"
          description="This product does not exist."
        />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Back button */}
      <Link href="/inventory">
        <Button variant="ghost" size="sm">
          <ArrowLeft className="h-4 w-4 mr-2" />
          Back to Inventory
        </Button>
      </Link>

      {/* Product header */}
      <div className="space-y-2">
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-2xl font-bold tracking-tight">
            {product.title}
          </h1>
          <StatusBadge status={product.status} />
        </div>
        <div className="flex flex-wrap items-center gap-4 text-sm text-muted-foreground">
          <span>
            Vendor: <span className="text-foreground">{product.vendor}</span>
          </span>
          <span>
            Type:{" "}
            <span className="text-foreground">{product.productType}</span>
          </span>
        </div>
      </div>

      {/* Variants */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">
            Variants
            <Badge variant="secondary" className="ml-2 text-xs">
              {product.variants.length}
            </Badge>
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="rounded-md border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-8"></TableHead>
                  <TableHead>Variant</TableHead>
                  <TableHead>SKU</TableHead>
                  <TableHead className="text-right">Price</TableHead>
                  <TableHead className="text-right">Compare At</TableHead>
                  <TableHead className="text-right">Stock</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {product.variants.map((variant) => {
                  const isExpanded = expandedVariants.has(variant.id);
                  const costs = getVariantCosts(variant);
                  const isAdding = addingCostFor === variant.id;

                  return (
                    <React.Fragment key={variant.id}>
                      {/* Variant row */}
                      <TableRow
                        className="cursor-pointer"
                        onClick={() => toggleVariant(variant.id)}
                      >
                        <TableCell className="w-8">
                          {isExpanded ? (
                            <ChevronDown className="h-4 w-4 text-muted-foreground" />
                          ) : (
                            <ChevronRight className="h-4 w-4 text-muted-foreground" />
                          )}
                        </TableCell>
                        <TableCell className="font-medium">
                          {variant.title}
                        </TableCell>
                        <TableCell className="font-mono text-xs text-muted-foreground">
                          {variant.sku}
                        </TableCell>
                        <TableCell className="text-right">
                          {formatCurrency(variant.price)}
                        </TableCell>
                        <TableCell className="text-right text-muted-foreground">
                          {variant.compareAtPrice
                            ? formatCurrency(variant.compareAtPrice)
                            : "-"}
                        </TableCell>
                        <TableCell className="text-right">
                          <span
                            className={cn(
                              "font-medium text-xs px-2 py-0.5 rounded-full",
                              stockBg(variant.inventoryQuantity),
                              stockColor(variant.inventoryQuantity)
                            )}
                          >
                            {variant.inventoryQuantity}
                          </span>
                        </TableCell>
                      </TableRow>

                      {/* Expanded cost details */}
                      {isExpanded && (
                        <TableRow className="bg-muted/30 hover:bg-muted/30">
                          <TableCell colSpan={6} className="p-0">
                            <div className="px-6 py-4 space-y-3">
                              <div className="flex items-center justify-between">
                                <h4 className="text-sm font-medium">
                                  Cost History
                                </h4>
                                {costs.length > 0 && (
                                  <p className="text-xs text-muted-foreground">
                                    Total COGS per unit:{" "}
                                    <span className="font-medium text-foreground">
                                      {formatCurrency(
                                        parseFloat(
                                          costs[costs.length - 1].unitCost
                                        ) +
                                          parseFloat(
                                            costs[costs.length - 1]
                                              .shippingCost
                                          ) +
                                          parseFloat(
                                            costs[costs.length - 1]
                                              .packagingCost
                                          )
                                      )}
                                    </span>
                                  </p>
                                )}
                              </div>
                              <div className="rounded-md border">
                                <table className="w-full text-sm">
                                  <thead>
                                    <tr className="border-b text-left text-muted-foreground">
                                      <th className="px-3 py-2 font-medium">
                                        Unit Cost
                                      </th>
                                      <th className="px-3 py-2 font-medium">
                                        Shipping
                                      </th>
                                      <th className="px-3 py-2 font-medium">
                                        Packaging
                                      </th>
                                      <th className="px-3 py-2 font-medium">
                                        Effective Date
                                      </th>
                                      <th className="px-3 py-2 font-medium">
                                        Total COGS
                                      </th>
                                    </tr>
                                  </thead>
                                  <tbody>
                                    {costs.map((cost, cIdx) => {
                                      const cogsTotal =
                                        parseFloat(cost.unitCost) +
                                        parseFloat(cost.shippingCost) +
                                        parseFloat(cost.packagingCost);
                                      return (
                                        <tr
                                          key={cIdx}
                                          className="border-b last:border-0"
                                        >
                                          <td className="px-3 py-2">
                                            {formatCurrency(cost.unitCost)}
                                          </td>
                                          <td className="px-3 py-2">
                                            {formatCurrency(cost.shippingCost)}
                                          </td>
                                          <td className="px-3 py-2">
                                            {formatCurrency(
                                              cost.packagingCost
                                            )}
                                          </td>
                                          <td className="px-3 py-2">
                                            {new Date(
                                              cost.effectiveDate
                                            ).toLocaleDateString("en-EG", {
                                              year: "numeric",
                                              month: "short",
                                              day: "numeric",
                                            })}
                                          </td>
                                          <td className="px-3 py-2 font-medium">
                                            {formatCurrency(cogsTotal)}
                                          </td>
                                        </tr>
                                      );
                                    })}

                                    {/* Inline add form */}
                                    {isAdding && (
                                      <CostInputForm
                                        onSave={(entry) =>
                                          handleSaveCost(variant.id, entry)
                                        }
                                        onCancel={() =>
                                          setAddingCostFor(null)
                                        }
                                      />
                                    )}
                                  </tbody>
                                </table>
                              </div>

                              {!isAdding && (
                                <Button
                                  variant="outline"
                                  size="sm"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setAddingCostFor(variant.id);
                                  }}
                                >
                                  <Plus className="h-4 w-4 mr-1" />
                                  Add Cost Entry
                                </Button>
                              )}
                            </div>
                          </TableCell>
                        </TableRow>
                      )}
                    </React.Fragment>
                  );
                })}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
