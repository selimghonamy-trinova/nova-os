import type { ShopifyOrderPayload, ShopifyProductPayload } from "./types.js";

export function mapShopifyOrder(raw: ShopifyOrderPayload, orgId: string) {
  const customer = raw.customer;
  return {
    orgId,
    shopifyOrderId: String(raw.id),
    orderNumber: String(raw.order_number),
    status: "open",
    financialStatus: raw.financial_status,
    fulfillmentStatus: raw.fulfillment_status,
    customerName: customer ? `${customer.first_name} ${customer.last_name}`.trim() : null,
    customerEmail: customer?.email ?? null,
    customerPhone: customer?.phone ?? null,
    totalPrice: raw.total_price,
    subtotalPrice: raw.subtotal_price,
    totalDiscounts: raw.total_discounts,
    totalShipping: raw.total_shipping_price_set?.shop_money?.amount ?? "0",
    currency: raw.currency,
    placedAt: new Date(raw.created_at),
  };
}

export function mapShopifyLineItems(
  raw: ShopifyOrderPayload,
  orgId: string,
  orderId: string
) {
  return raw.line_items.map((li) => ({
    orgId,
    orderId,
    shopifyLineItemId: String(li.id),
    title: li.title,
    sku: li.sku,
    quantity: li.quantity,
    unitPrice: li.price,
    totalDiscount: li.total_discount,
    totalPrice: String(Number(li.price) * li.quantity - Number(li.total_discount)),
  }));
}

export function mapShopifyProduct(raw: ShopifyProductPayload, orgId: string) {
  return {
    orgId,
    shopifyProductId: String(raw.id),
    title: raw.title,
    status: raw.status,
    vendor: raw.vendor,
    productType: raw.product_type,
  };
}

export function mapShopifyVariants(
  raw: ShopifyProductPayload,
  orgId: string,
  productId: string
) {
  return raw.variants.map((v) => ({
    orgId,
    productId,
    shopifyVariantId: String(v.id),
    sku: v.sku,
    title: v.title,
    price: v.price,
    compareAtPrice: v.compare_at_price,
    inventoryQuantity: v.inventory_quantity,
    barcode: v.barcode,
  }));
}
