export const SHOPIFY_ADMIN = "https://admin.shopify.com/store/wcky1m-jx";
export const BOSTA_DASHBOARD = "https://business.bosta.co/deliveries";
export const BOSTA_TRACKING = "https://track.bosta.co/tracking";

export function shopifyOrderUrl(shopifyOrderId: string | null | undefined): string | null {
  if (!shopifyOrderId) return null;
  return `${SHOPIFY_ADMIN}/orders/${shopifyOrderId}`;
}

export function bostaDeliveryUrl(bostaDeliveryId: string | null | undefined): string | null {
  if (!bostaDeliveryId) return null;
  return `${BOSTA_DASHBOARD}/${bostaDeliveryId}`;
}

export function bostaTrackingUrl(trackingNumber: string | null | undefined): string | null {
  if (!trackingNumber) return null;
  return `${BOSTA_TRACKING}/${trackingNumber}`;
}
