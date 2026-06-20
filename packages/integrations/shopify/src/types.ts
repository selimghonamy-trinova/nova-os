export interface ShopifyOrderPayload {
  id: number;
  order_number: number;
  name: string;
  financial_status: string;
  fulfillment_status: string | null;
  customer: { first_name: string; last_name: string; email: string; phone: string | null } | null;
  total_price: string;
  subtotal_price: string;
  total_discounts: string;
  total_shipping_price_set: { shop_money: { amount: string } };
  currency: string;
  created_at: string;
  line_items: ShopifyLineItemPayload[];
}

export interface ShopifyLineItemPayload {
  id: number;
  variant_id: number | null;
  title: string;
  sku: string | null;
  quantity: number;
  price: string;
  total_discount: string;
}

export interface ShopifyProductPayload {
  id: number;
  title: string;
  status: string;
  vendor: string | null;
  product_type: string | null;
  variants: ShopifyVariantPayload[];
}

export interface ShopifyVariantPayload {
  id: number;
  title: string;
  sku: string | null;
  price: string;
  compare_at_price: string | null;
  inventory_quantity: number;
  barcode: string | null;
}

export interface ShopifyRefundPayload {
  id: number;
  order_id: number;
  note: string | null;
  refund_line_items: { line_item_id: number; quantity: number; subtotal: string }[];
  created_at: string;
}

export type ShopifyWebhookTopic =
  | "orders/create"
  | "orders/updated"
  | "refunds/create"
  | "products/create"
  | "products/update"
  | "products/delete"
  | "app/uninstalled";
