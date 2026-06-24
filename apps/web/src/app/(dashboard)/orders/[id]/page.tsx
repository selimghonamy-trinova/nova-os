"use client";

import * as React from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  ArrowLeft, Package, Truck, Pencil, Save, X, MapPin,
  DollarSign, RotateCcw, MessageSquare, ExternalLink,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Skeleton } from "@/components/ui/skeleton";
import { StatusBadge } from "@/components/common/status-badge";
import { CopyButton } from "@/components/common/copy-button";
import { EmptyState } from "@/components/common/empty-state";
import { formatCurrency, formatRelativeDate, formatNovaOsId, cn } from "@/lib/utils";
import { useOrder } from "@/lib/hooks/use-orders";
import { apiClient } from "@/lib/api-client";
import { useQueryClient } from "@tanstack/react-query";

const SHOPIFY_ADMIN = "https://admin.shopify.com/store/wcky1m-jx";
const BOSTA_DASHBOARD = "https://business.bosta.co/deliveries";

function formatFullDate(ts: string): string {
  return new Date(ts).toLocaleDateString("en-EG", { weekday: "short", year: "numeric", month: "short", day: "numeric" });
}

const STATUS_COLORS: Record<string, string> = {
  pending: "bg-gray-400", picked_up: "bg-blue-400", in_transit: "bg-blue-500",
  delivered: "bg-green-500", returned: "bg-orange-500", cancelled: "bg-red-500",
};

const TYPE_LABELS: Record<string, string> = {
  send: "Send", return_to_origin: "RTO", customer_return_pickup: "Return Pickup", exchange: "Exchange",
};

function OrderDetailSkeleton() {
  return (
    <div className="space-y-6">
      <Skeleton className="h-8 w-32" />
      <div className="space-y-3"><Skeleton className="h-9 w-48" /><Skeleton className="h-5 w-64" /></div>
      <div className="grid grid-cols-1 lg:grid-cols-[65%_35%] gap-6">
        <div className="space-y-6"><Card><CardContent className="p-4">{Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-12 w-full mb-3" />)}</CardContent></Card></div>
        <div className="space-y-6"><Card><CardContent className="p-4"><Skeleton className="h-20 w-full" /></CardContent></Card></div>
      </div>
    </div>
  );
}

export default function OrderDetailPage() {
  const params = useParams<{ id: string }>();
  const qc = useQueryClient();
  const { data: order, isLoading, error } = useOrder(params.id);

  const [editingNotes, setEditingNotes] = React.useState(false);
  const [notes, setNotes] = React.useState("");
  const [saving, setSaving] = React.useState(false);

  React.useEffect(() => { if (order) setNotes(order.notes || ""); }, [order]);

  async function saveNotes() {
    setSaving(true);
    try {
      await apiClient(`/api/orders/${params.id}`, { method: "PATCH", body: JSON.stringify({ notes }) });
      qc.invalidateQueries({ queryKey: ["orders", params.id] });
      setEditingNotes(false);
    } catch (err) { console.error(err); }
    finally { setSaving(false); }
  }

  if (isLoading) return <OrderDetailSkeleton />;
  if (error || !order) {
    return (
      <div className="space-y-4">
        <Link href="/orders"><Button variant="ghost" size="sm"><ArrowLeft className="h-4 w-4 mr-2" />Back to Orders</Button></Link>
        <EmptyState title={error ? "Failed to load order" : "Order not found"} description={error?.message || "This order does not exist."} />
      </div>
    );
  }

  const subtotal = Number(order.subtotalPrice) || 0;
  const discounts = Number(order.totalDiscounts) || 0;
  const shipping = Number(order.totalShipping) || 0;
  const total = Number(order.totalPrice) || 0;
  const orderShipments: any[] = order.shipments ?? [];
  const orderRefunds: any[] = order.refunds ?? [];
  const totalShippingCost = orderShipments.reduce((s: number, sh: any) => s + Number(sh.shippingCost || 0), 0);
  const totalCod = orderShipments.reduce((s: number, sh: any) => s + Number(sh.codAmount || 0), 0);

  return (
    <div className="space-y-6">
      <Link href="/orders"><Button variant="ghost" size="sm"><ArrowLeft className="h-4 w-4 mr-2" />Back to Orders</Button></Link>

      {/* Header */}
      <div className="space-y-3">
        <div className="flex items-center gap-4 flex-wrap">
          <h1 className="text-3xl font-bold tracking-tight">
            {order.novaOsNumber ? formatNovaOsId(Number(order.novaOsNumber)) : `Order ${order.id}`}
          </h1>
          {/* External links */}
          <div className="flex items-center gap-2">
            {order.shopifyOrderId && (
              <a href={`${SHOPIFY_ADMIN}/orders/${order.shopifyOrderId}`} target="_blank" rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-xs bg-blue-500/10 text-blue-700 dark:text-blue-400 border border-blue-500/30 px-2.5 py-1 rounded-md hover:bg-blue-500/20 transition-colors">
                Shopify<ExternalLink className="h-3 w-3" />
              </a>
            )}
            {orderShipments.length > 0 && orderShipments[0].bostaTrackingNumber && (
              <a href={`${BOSTA_DASHBOARD}/${orderShipments[0].bostaDeliveryId || orderShipments[0].bostaTrackingNumber}`} target="_blank" rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-xs bg-orange-500/10 text-orange-700 dark:text-orange-400 border border-orange-500/30 px-2.5 py-1 rounded-md hover:bg-orange-500/20 transition-colors">
                Bosta<ExternalLink className="h-3 w-3" />
              </a>
            )}
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          {order.orderNumber && (
            <span className="inline-flex items-center gap-1 text-sm text-muted-foreground">
              Shopify #{order.orderNumber} <CopyButton text={String(order.orderNumber)} showText={false} />
            </span>
          )}
          {orderShipments.length > 0 && (
            <span className="inline-flex items-center gap-1 text-sm text-muted-foreground">
              Bosta: {orderShipments[0].bostaTrackingNumber} <CopyButton text={orderShipments[0].bostaTrackingNumber} showText={false} />
            </span>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {order.financialStatus && <StatusBadge status={order.financialStatus} />}
          {order.fulfillmentStatus && <StatusBadge status={order.fulfillmentStatus} />}
          {order.placedAt && <span className="text-sm text-muted-foreground">{formatRelativeDate(order.placedAt)} &middot; {formatFullDate(order.placedAt)}</span>}
        </div>
      </div>

      {/* Two-column layout */}
      <div className="grid grid-cols-1 lg:grid-cols-[65%_35%] gap-6">
        {/* LEFT COLUMN */}
        <div className="space-y-6">
          {/* Line Items */}
          <Card>
            <CardHeader><CardTitle className="text-base flex items-center gap-2"><Package className="h-4 w-4" />Line Items</CardTitle></CardHeader>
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
                    {order.lineItems?.length > 0 ? order.lineItems.map((item: any) => (
                      <TableRow key={item.id}>
                        <TableCell className="font-medium whitespace-nowrap">{item.title}</TableCell>
                        <TableCell className="text-muted-foreground font-mono text-xs">{item.sku || "-"}</TableCell>
                        <TableCell className="text-center">{Number(item.quantity)}</TableCell>
                        <TableCell className="text-right whitespace-nowrap">{formatCurrency(Number(item.unitPrice))}</TableCell>
                        <TableCell className="text-right whitespace-nowrap">{formatCurrency(Number(item.totalPrice))}</TableCell>
                      </TableRow>
                    )) : (
                      <TableRow><TableCell colSpan={5} className="text-center text-muted-foreground py-6">No line items</TableCell></TableRow>
                    )}
                  </TableBody>
                </Table>
              </div>
            </CardContent>
          </Card>

          {/* Shipments */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base flex items-center gap-2">
                <Truck className="h-4 w-4" />Bosta Shipments
                {orderShipments.length > 0 && <Badge variant="secondary" className="text-xs">{orderShipments.length}</Badge>}
              </CardTitle>
            </CardHeader>
            <CardContent>
              {orderShipments.length === 0 ? (
                <p className="text-sm text-muted-foreground py-4 text-center">No shipments linked to this order</p>
              ) : (
                <div className="space-y-3">
                  {orderShipments.map((sh: any) => (
                    <div key={sh.id} className="rounded-lg border p-4 space-y-2">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <span className={cn("h-2 w-2 rounded-full", STATUS_COLORS[sh.status] ?? "bg-gray-400")} />
                          <span className="font-medium text-sm capitalize">{sh.status?.replace(/_/g, " ")}</span>
                          <Badge variant="outline" className="text-[10px]">{TYPE_LABELS[sh.shipmentType] ?? sh.shipmentType}</Badge>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-xs text-muted-foreground">{sh.bostaTrackingNumber}</span>
                          <CopyButton text={sh.bostaTrackingNumber} showText={false} />
                          <a href={`${BOSTA_DASHBOARD}/${sh.bostaDeliveryId || sh.bostaTrackingNumber}`} target="_blank" rel="noopener noreferrer"
                            className="text-orange-600 dark:text-orange-400 hover:underline">
                            <ExternalLink className="h-3.5 w-3.5" />
                          </a>
                        </div>
                      </div>
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                        <div>
                          <p className="text-muted-foreground">Customer</p>
                          <p className="font-medium">{sh.receiverName || "-"}</p>
                          {sh.receiverPhone && <p className="text-muted-foreground">{sh.receiverPhone}</p>}
                        </div>
                        <div>
                          <p className="text-muted-foreground">City</p>
                          <p className="font-medium flex items-center gap-1"><MapPin className="h-3 w-3" />{sh.dropoffCity || "-"}</p>
                          {sh.dropoffAddress && <p className="text-muted-foreground truncate max-w-[150px]">{sh.dropoffAddress}</p>}
                        </div>
                        <div>
                          <p className="text-muted-foreground">COD</p>
                          <p className="font-medium">{Number(sh.codAmount) > 0 ? formatCurrency(Number(sh.codAmount)) : "-"}</p>
                          {Number(sh.codCollected) > 0 && <p className="text-green-600 dark:text-green-400">Collected: {formatCurrency(Number(sh.codCollected))}</p>}
                        </div>
                        <div>
                          <p className="text-muted-foreground">Shipping Cost</p>
                          <p className="font-medium text-red-600 dark:text-red-400">{formatCurrency(Number(sh.shippingCost || 0))}</p>
                        </div>
                      </div>
                      {(sh.attemptsCount > 0 || sh.businessReference) && (
                        <div className="flex gap-4 text-[11px] text-muted-foreground">
                          {sh.attemptsCount > 0 && <span>Delivery attempts: {sh.attemptsCount}</span>}
                          {sh.businessReference && <span>Ref: {sh.businessReference}</span>}
                        </div>
                      )}
                    </div>
                  ))}
                  <div className="flex justify-between pt-2 border-t text-sm">
                    <span className="text-muted-foreground">Total shipping cost (Bosta)</span>
                    <span className="font-semibold text-red-600 dark:text-red-400">{formatCurrency(totalShippingCost)}</span>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Refunds */}
          {orderRefunds.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle className="text-base flex items-center gap-2">
                  <RotateCcw className="h-4 w-4" />Refunds
                  <Badge variant="secondary" className="text-xs">{orderRefunds.length}</Badge>
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="rounded-md border">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Reason</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead className="text-right">Amount</TableHead>
                        <TableHead>Date</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {orderRefunds.map((r: any) => (
                        <TableRow key={r.id}>
                          <TableCell className="text-sm">{r.reason || "-"}</TableCell>
                          <TableCell><StatusBadge status={r.status} /></TableCell>
                          <TableCell className="text-right text-red-600 dark:text-red-400 font-medium">{formatCurrency(Number(r.amount))}</TableCell>
                          <TableCell className="text-xs text-muted-foreground">{r.refundedAt ? formatRelativeDate(r.refundedAt) : "-"}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              </CardContent>
            </Card>
          )}
        </div>

        {/* RIGHT COLUMN */}
        <div className="space-y-6">
          {/* Customer */}
          <Card>
            <CardHeader><CardTitle className="text-base">Customer</CardTitle></CardHeader>
            <CardContent className="space-y-3">
              <p className="text-lg font-semibold">{order.customerName || "-"}</p>
              <div className="space-y-1.5">
                {order.customerEmail && <CopyButton text={order.customerEmail} />}
                {order.customerPhone && <><br /><CopyButton text={order.customerPhone} /></>}
              </div>
              {order.customerEmail && (
                <Link href={`/customers/${encodeURIComponent(order.customerEmail)}`}>
                  <Button variant="outline" size="sm" className="w-full mt-2">View Customer Profile</Button>
                </Link>
              )}
            </CardContent>
          </Card>

          {/* Financial Summary */}
          <Card>
            <CardHeader><CardTitle className="text-base flex items-center gap-2"><DollarSign className="h-4 w-4" />Financial Summary</CardTitle></CardHeader>
            <CardContent>
              <div className="space-y-1.5 text-sm">
                <div className="flex justify-between"><span className="text-muted-foreground">Subtotal</span><span>{formatCurrency(subtotal)}</span></div>
                {discounts > 0 && <div className="flex justify-between"><span className="text-muted-foreground">Discounts</span><span className="text-red-600 dark:text-red-400">({formatCurrency(discounts)})</span></div>}
                <div className="flex justify-between"><span className="text-muted-foreground">Shipping charged</span><span>{formatCurrency(shipping)}</span></div>
                <Separator className="my-2" />
                <div className="flex justify-between font-semibold text-base"><span>Order Total</span><span>{formatCurrency(total)}</span></div>
                {totalShippingCost > 0 && (
                  <>
                    <Separator className="my-2" />
                    <div className="flex justify-between text-xs"><span className="text-muted-foreground">Bosta shipping cost</span><span className="text-red-600 dark:text-red-400">{formatCurrency(totalShippingCost)}</span></div>
                    {totalCod > 0 && <div className="flex justify-between text-xs"><span className="text-muted-foreground">COD amount</span><span>{formatCurrency(totalCod)}</span></div>}
                    <div className="flex justify-between text-xs font-medium"><span className="text-muted-foreground">Net after shipping</span><span>{formatCurrency(total - totalShippingCost)}</span></div>
                  </>
                )}
              </div>
            </CardContent>
          </Card>

          {/* Notes */}
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle className="text-base flex items-center gap-2"><MessageSquare className="h-4 w-4" />Notes</CardTitle>
                {!editingNotes && <Button variant="ghost" size="sm" onClick={() => setEditingNotes(true)}><Pencil className="h-3 w-3" /></Button>}
              </div>
            </CardHeader>
            <CardContent>
              {editingNotes ? (
                <div className="space-y-2">
                  <Textarea value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Add notes..." rows={4} />
                  <div className="flex gap-2">
                    <Button size="sm" onClick={saveNotes} disabled={saving}><Save className="h-4 w-4 mr-1" />{saving ? "Saving..." : "Save"}</Button>
                    <Button size="sm" variant="ghost" onClick={() => { setEditingNotes(false); setNotes(order.notes || ""); }}><X className="h-4 w-4 mr-1" />Cancel</Button>
                  </div>
                </div>
              ) : (
                <p className="text-sm text-muted-foreground whitespace-pre-wrap">{order.notes || "No notes yet."}</p>
              )}
            </CardContent>
          </Card>

          {/* Quick Links */}
          <Card>
            <CardHeader><CardTitle className="text-base flex items-center gap-2"><ExternalLink className="h-4 w-4" />Quick Links</CardTitle></CardHeader>
            <CardContent className="space-y-2">
              {order.shopifyOrderId && (
                <a href={`${SHOPIFY_ADMIN}/orders/${order.shopifyOrderId}`} target="_blank" rel="noopener noreferrer"
                  className="flex items-center gap-2 text-sm text-blue-600 dark:text-blue-400 hover:underline">
                  <ExternalLink className="h-3.5 w-3.5" />View in Shopify Admin
                </a>
              )}
              {orderShipments.map((sh: any) => (
                <a key={sh.id} href={`${BOSTA_DASHBOARD}/${sh.bostaDeliveryId || sh.bostaTrackingNumber}`} target="_blank" rel="noopener noreferrer"
                  className="flex items-center gap-2 text-sm text-orange-600 dark:text-orange-400 hover:underline">
                  <ExternalLink className="h-3.5 w-3.5" />Bosta: {sh.bostaTrackingNumber}
                </a>
              ))}
              <a href={`https://track.bosta.co/tracking/${orderShipments[0]?.bostaTrackingNumber}`} target="_blank" rel="noopener noreferrer"
                className={`flex items-center gap-2 text-sm text-green-600 dark:text-green-400 hover:underline ${!orderShipments.length ? 'hidden' : ''}`}>
                <Truck className="h-3.5 w-3.5" />Customer Tracking Page
              </a>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
