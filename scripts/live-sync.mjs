#!/usr/bin/env node
/**
 * Live incremental sync — polls Shopify + Bosta every 30s for new/updated data.
 * Only fetches recent changes, not the full history.
 * Usage: node scripts/live-sync.mjs
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import postgres from "postgres";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");

const envFile = fs.readFileSync(path.join(ROOT, ".env.local"), "utf-8");
const env = {};
for (const line of envFile.split("\n")) {
  const [key, ...rest] = line.split("=");
  if (key && rest.length) env[key.trim()] = rest.join("=").trim();
}

const DATABASE_URL = env.DATABASE_URL;
const SHOPIFY_DOMAIN = env.SHOPIFY_DOMAIN;
const SHOPIFY_TOKEN = env.SHOPIFY_ACCESS_TOKEN;
const BOSTA_KEY = env.BOSTA_API_KEY;
const ORG_ID = "00000000-0000-0000-0000-000000000001";
const INTERVAL = 30_000;

const sql = postgres(DATABASE_URL, { max: 2 });

async function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

const CITY_ZONE = {
  Cairo: "cairo_giza", Giza: "cairo_giza",
  Alexandria: "alex_behira", Behira: "alex_behira",
  Dakahlia: "delta_canal", "El Kalioubia": "delta_canal", Gharbia: "delta_canal",
  "Kafr Alsheikh": "delta_canal", Monufia: "delta_canal", Sharqia: "delta_canal",
  Damietta: "delta_canal", Ismailia: "delta_canal", "Port Said": "delta_canal", Suez: "delta_canal",
  Fayoum: "near_upper", "Bani Suif": "near_upper", Menya: "near_upper", Assuit: "near_upper", Sohag: "near_upper",
  Qena: "far_upper", Luxor: "far_upper", Aswan: "far_upper", "Red Sea": "far_upper", Matrouh: "far_upper",
  "North Coast": "north_coast",
  "North Sinai": "sinai", "South Sinai": "sinai", "New Valley": "sinai",
};
const ZONE_RATES = {
  cairo_giza: { send: 62.7, exchange: 79.8, customer_return_pickup: 74.1, return_to_origin: 34.2 },
  alex_behira: { send: 67.3, exchange: 84.4, customer_return_pickup: 74.1, return_to_origin: 38.8 },
  delta_canal: { send: 75.2, exchange: 92.3, customer_return_pickup: 74.1, return_to_origin: 46.7 },
  near_upper: { send: 90.1, exchange: 107.2, customer_return_pickup: 74.1, return_to_origin: 61.6 },
  far_upper: { send: 102.6, exchange: 119.7, customer_return_pickup: 74.1, return_to_origin: 74.1 },
  north_coast: { send: 107.2, exchange: 124.3, customer_return_pickup: 74.1, return_to_origin: 78.7 },
  sinai: { send: 127.7, exchange: 144.8, customer_return_pickup: 74.1, return_to_origin: 99.2 },
};

function calcCost(city, type) {
  const zone = CITY_ZONE[city];
  if (!zone) return 0;
  return ZONE_RATES[zone][type] || ZONE_RATES[zone].send || 0;
}

function mapStatus(code) {
  return { 10: "pending", 21: "picked_up", 22: "in_transit", 24: "in_transit", 30: "in_transit", 41: "in_transit", 45: "delivered", 46: "returned", 48: "cancelled", 100: "cancelled" }[code] || "pending";
}

function mapType(code) {
  return { 10: "send", 20: "return_to_origin", 25: "customer_return_pickup", 30: "exchange" }[code] || "send";
}

// ─── Shopify: fetch recent orders (last 2 minutes) ────────────────────────

async function syncRecentOrders() {
  const since = new Date(Date.now() - 120_000).toISOString();

  const res = await fetch(
    `https://${SHOPIFY_DOMAIN}/admin/api/2024-10/orders.json?limit=50&status=any&updated_at_min=${since}`,
    { headers: { "X-Shopify-Access-Token": SHOPIFY_TOKEN } }
  );
  if (!res.ok) { console.error(`  Shopify ${res.status}`); return 0; }
  const { orders } = await res.json();
  if (!orders?.length) return 0;

  const [maxRow] = await sql`SELECT COALESCE(MAX(nova_os_number), 0) as n FROM orders WHERE org_id = ${ORG_ID}`;
  let nextNum = maxRow.n + 1;
  let newCount = 0;

  for (const o of orders) {
    const sid = String(o.id);
    const [existing] = await sql`SELECT id FROM orders WHERE org_id = ${ORG_ID} AND shopify_order_id = ${sid} LIMIT 1`;

    if (existing) {
      await sql`UPDATE orders SET financial_status = ${o.financial_status}, fulfillment_status = ${o.fulfillment_status}, total_price = ${o.total_price}, updated_at = now() WHERE id = ${existing.id}`;
    } else {
      const customer = o.customer;
      const name = customer ? `${customer.first_name || ""} ${customer.last_name || ""}`.trim() : null;
      const [order] = await sql`
        INSERT INTO orders (org_id, shopify_order_id, nova_os_number, order_number, status, financial_status, fulfillment_status, customer_name, customer_email, customer_phone, total_price, subtotal_price, total_discounts, total_shipping, currency, placed_at)
        VALUES (${ORG_ID}, ${sid}, ${nextNum}, ${String(o.order_number)}, ${"open"}, ${o.financial_status}, ${o.fulfillment_status}, ${name}, ${customer?.email || null}, ${customer?.phone || null}, ${o.total_price}, ${o.subtotal_price}, ${o.total_discounts}, ${o.total_shipping_price_set?.shop_money?.amount || "0"}, ${o.currency}, ${new Date(o.created_at)})
        ON CONFLICT (org_id, shopify_order_id) DO NOTHING RETURNING id
      `;
      if (order) {
        nextNum++;
        newCount++;
        for (const li of o.line_items || []) {
          let variantId = null;
          if (li.variant_id) {
            const [v] = await sql`SELECT id FROM variants WHERE org_id = ${ORG_ID} AND shopify_variant_id = ${String(li.variant_id)} LIMIT 1`;
            if (v) variantId = v.id;
          }
          await sql`
            INSERT INTO order_line_items (org_id, order_id, variant_id, shopify_line_item_id, title, sku, quantity, unit_price, total_discount, total_price)
            VALUES (${ORG_ID}, ${order.id}, ${variantId}, ${String(li.id)}, ${li.title}, ${li.sku}, ${li.quantity}, ${li.price}, ${li.total_discount || "0"}, ${String(Number(li.price) * li.quantity)})
            ON CONFLICT (org_id, shopify_line_item_id) DO NOTHING
          `;
        }
        for (const refund of o.refunds || []) {
          const amt = refund.refund_line_items?.reduce((s, r) => s + Number(r.subtotal), 0) || 0;
          await sql`
            INSERT INTO refunds_returns (org_id, order_id, shopify_refund_id, reason, amount, status, refunded_at)
            VALUES (${ORG_ID}, ${order.id}, ${String(refund.id)}, ${refund.note || "No reason"}, ${String(amt)}, ${"refunded"}, ${new Date(refund.created_at)})
            ON CONFLICT (org_id, shopify_refund_id) DO UPDATE SET amount = EXCLUDED.amount
          `;
        }
      }
    }
  }
  return newCount;
}

// ─── Bosta: fetch first 2 pages (most recent 100 deliveries) ──────────────

async function syncRecentBosta() {
  const orderRows = await sql`SELECT id, shopify_order_id, order_number FROM orders WHERE org_id = ${ORG_ID}`;
  const byShopifyId = new Map();
  const byNumber = new Map();
  for (const r of orderRows) {
    byShopifyId.set(r.shopify_order_id, r.id);
    byNumber.set(`#${r.order_number}`, r.id);
  }

  let updated = 0;
  for (let page = 1; page <= 2; page++) {
    const res = await fetch(`https://app.bosta.co/api/v0/deliveries?page=${page}&perPage=50`, {
      headers: { Authorization: BOSTA_KEY },
    });
    if (!res.ok) break;
    const data = await res.json();
    const deliveries = data.deliveries || [];
    if (!deliveries.length) break;

    const CUTOFF = new Date("2026-06-01T00:00:00+02:00").getTime();
    for (const d of deliveries) {
      const ca = d.createdAt ? new Date(d.createdAt).getTime() : 0;
      if (ca && ca < CUTOFF) continue;
      const tracking = d.trackingNumber || d._id;
      const stateCode = d.state?.code ?? 10;
      const typeCode = d.type?.code ?? 10;
      const status = mapStatus(stateCode);
      const shipType = mapType(typeCode);
      let orderId = null;
      if (d.shopifyInfo?.orderId) orderId = byShopifyId.get(String(d.shopifyInfo.orderId)) || null;
      if (!orderId && d.businessReference) orderId = byNumber.get(d.businessReference.replace(/^wcky1m-jx:/, "")) || null;

      const city = d.dropOffAddress?.city?.name || null;
      const cost = calcCost(city, shipType);

      await sql`
        INSERT INTO shipments (org_id, order_id, bosta_tracking_number, bosta_delivery_id, status, shipment_type, bosta_state_code, bosta_state_value, cod_amount, cod_collected, shipping_cost, receiver_name, receiver_phone, dropoff_city, dropoff_address, business_reference, attempts_count, shipped_at, delivered_at)
        VALUES (${ORG_ID}, ${orderId}, ${tracking}, ${d._id || null}, ${status}, ${shipType}, ${stateCode}, ${d.state?.value || null}, ${String(d.cod || 0)}, ${String(d.collectedAmount || 0)}, ${String(cost)}, ${d.receiver?.fullName || null}, ${d.receiver?.phone || null}, ${city}, ${d.dropOffAddress?.firstLine || null}, ${d.businessReference || null}, ${d.attemptsCount || 0}, ${d.pickupDate ? new Date(d.pickupDate) : null}, ${status === "delivered" && d.state?.deliveryTime ? new Date(d.state.deliveryTime) : null})
        ON CONFLICT (org_id, bosta_tracking_number) DO UPDATE SET
          status = EXCLUDED.status, bosta_state_code = EXCLUDED.bosta_state_code, bosta_state_value = EXCLUDED.bosta_state_value,
          cod_collected = EXCLUDED.cod_collected, shipping_cost = EXCLUDED.shipping_cost, attempts_count = EXCLUDED.attempts_count,
          delivered_at = EXCLUDED.delivered_at, order_id = COALESCE(EXCLUDED.order_id, shipments.order_id), updated_at = now()
      `;
      updated++;
    }
  }
  return updated;
}

// ─── Sync products (inventory quantities change) ──────────────────────────

async function syncProducts() {
  const res = await fetch(
    `https://${SHOPIFY_DOMAIN}/admin/api/2024-10/products.json?limit=250`,
    { headers: { "X-Shopify-Access-Token": SHOPIFY_TOKEN } }
  );
  if (!res.ok) return;
  const { products } = await res.json();

  for (const p of products) {
    const img = p.image?.src || p.images?.[0]?.src || null;
    const [product] = await sql`
      INSERT INTO products (org_id, shopify_product_id, title, status, vendor, product_type, image_url, tags, handle)
      VALUES (${ORG_ID}, ${String(p.id)}, ${p.title}, ${p.status}, ${p.vendor}, ${p.product_type}, ${img}, ${p.tags || null}, ${p.handle || null})
      ON CONFLICT (org_id, shopify_product_id) DO UPDATE SET title = EXCLUDED.title, status = EXCLUDED.status, vendor = EXCLUDED.vendor, product_type = EXCLUDED.product_type, image_url = EXCLUDED.image_url, tags = EXCLUDED.tags, handle = EXCLUDED.handle, updated_at = now()
      RETURNING id
    `;
    for (const v of p.variants || []) {
      await sql`
        INSERT INTO variants (org_id, product_id, shopify_variant_id, sku, title, price, compare_at_price, inventory_quantity, barcode)
        VALUES (${ORG_ID}, ${product.id}, ${String(v.id)}, ${v.sku}, ${v.title}, ${v.price}, ${v.compare_at_price}, ${v.inventory_quantity}, ${v.barcode})
        ON CONFLICT (org_id, shopify_variant_id) DO UPDATE SET sku = EXCLUDED.sku, title = EXCLUDED.title, price = EXCLUDED.price, compare_at_price = EXCLUDED.compare_at_price, inventory_quantity = EXCLUDED.inventory_quantity
      `;
    }
  }
}

// ─── Main loop ────────────────────────────────────────────────────────────

let cycle = 0;

async function tick() {
  cycle++;
  const t = new Date().toLocaleTimeString("en-EG", { hour12: false });
  try {
    const newOrders = await syncRecentOrders();
    const bostaUpdated = await syncRecentBosta();

    // Sync products every 5 minutes (every 10th cycle)
    if (cycle % 10 === 0) await syncProducts();

    if (newOrders > 0 || cycle % 10 === 0) {
      const [c] = await sql`SELECT count(*) as n FROM orders WHERE org_id = ${ORG_ID} AND placed_at::date = CURRENT_DATE`;
      process.stdout.write(`\r[${t}] ✓ +${newOrders} orders | ${bostaUpdated} shipments updated | Today: ${c.n} orders   `);
    } else {
      process.stdout.write(`\r[${t}] ✓ synced (${bostaUpdated} shipments)                                    `);
    }
  } catch (err) {
    process.stdout.write(`\r[${t}] ✗ ${err.message}                                    `);
  }
}

console.log("🔄 Nova OS Live Sync — polling every 30s");
console.log("   Press Ctrl+C to stop\n");

// Run immediately, then every 30s
tick();
setInterval(tick, INTERVAL);
