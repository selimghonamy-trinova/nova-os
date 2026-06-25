#!/usr/bin/env node
/**
 * Full sync — pulls ALL data from Shopify + Bosta with proper rate limit handling.
 * Usage: node scripts/sync-all.mjs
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

const sql = postgres(DATABASE_URL, { max: 3 });

async function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

// Parse the Shopify Link header and return ONLY the next-page cursor (never previous).
function parseNextPageInfo(linkHeader) {
  if (!linkHeader) return null;
  // Link header format: <url1>; rel="previous", <url2>; rel="next"
  for (const part of linkHeader.split(",")) {
    if (part.includes('rel="next"')) {
      const match = part.match(/[?&]page_info=([^>&]+)/);
      return match ? decodeURIComponent(match[1]) : null;
    }
  }
  return null;
}

// Rate-limited Shopify fetch — respects X-Shopify-Shop-Api-Call-Limit header
async function shopifyFetch(url, retries = 3) {
  for (let attempt = 0; attempt < retries; attempt++) {
    const res = await fetch(url, {
      headers: { "X-Shopify-Access-Token": SHOPIFY_TOKEN },
    });

    if (res.status === 429) {
      const retryAfter = res.headers.get("Retry-After") || "2";
      console.log(`   ⏳ Rate limited, waiting ${retryAfter}s...`);
      await sleep(Number(retryAfter) * 1000);
      continue;
    }

    if (!res.ok) throw new Error(`Shopify ${res.status}: ${await res.text()}`);

    // Check remaining calls
    const callLimit = res.headers.get("X-Shopify-Shop-Api-Call-Limit");
    if (callLimit) {
      const [used, max] = callLimit.split("/").map(Number);
      if (used > max - 5) {
        await sleep(1000); // Slow down when approaching limit
      }
    }

    return res;
  }
  throw new Error("Max retries exceeded");
}

// ─── Shopify Products ───────────────────────────────────────────

async function syncProducts() {
  console.log("\n📦 Syncing products...");
  let total = 0;
  let pageInfo = null;

  while (true) {
    let url;
    if (pageInfo) {
      url = `https://${SHOPIFY_DOMAIN}/admin/api/2024-10/products.json?limit=250&page_info=${pageInfo}`;
    } else {
      url = `https://${SHOPIFY_DOMAIN}/admin/api/2024-10/products.json?limit=250`;
    }

    const res = await shopifyFetch(url);
    const data = await res.json();
    const products = data.products;
    if (!products.length) break;

    for (const p of products) {
      const imageUrl = p.image?.src || p.images?.[0]?.src || null;
      const tags = p.tags || null;
      const handle = p.handle || null;
      const [product] = await sql`
        INSERT INTO products (org_id, shopify_product_id, title, status, vendor, product_type, image_url, tags, handle)
        VALUES (${ORG_ID}, ${String(p.id)}, ${p.title}, ${p.status}, ${p.vendor}, ${p.product_type}, ${imageUrl}, ${tags}, ${handle})
        ON CONFLICT (org_id, shopify_product_id) DO UPDATE SET
          title = EXCLUDED.title, status = EXCLUDED.status, vendor = EXCLUDED.vendor,
          product_type = EXCLUDED.product_type, image_url = EXCLUDED.image_url,
          tags = EXCLUDED.tags, handle = EXCLUDED.handle, updated_at = now()
        RETURNING id
      `;

      for (const v of p.variants || []) {
        await sql`
          INSERT INTO variants (org_id, product_id, shopify_variant_id, sku, title, price, compare_at_price, inventory_quantity, barcode)
          VALUES (${ORG_ID}, ${product.id}, ${String(v.id)}, ${v.sku}, ${v.title}, ${v.price}, ${v.compare_at_price}, ${v.inventory_quantity}, ${v.barcode})
          ON CONFLICT (org_id, shopify_variant_id) DO UPDATE SET
            sku = EXCLUDED.sku, title = EXCLUDED.title, price = EXCLUDED.price,
            compare_at_price = EXCLUDED.compare_at_price, inventory_quantity = EXCLUDED.inventory_quantity
        `;
      }
      total++;
    }

    pageInfo = parseNextPageInfo(res.headers.get("link"));
    if (!pageInfo) break;

    process.stdout.write(`   ${total} products...\r`);
  }
  console.log(`   ✓ ${total} products synced`);
}

// ─── Shopify Orders ─────────────────────────────────────────────

async function syncOrders() {
  console.log("\n🛒 Syncing orders...");
  let total = 0;
  let pageInfo = null;

  // Get current max nova_os_number
  const [maxRow] = await sql`SELECT COALESCE(MAX(nova_os_number), 0) as max_num FROM orders WHERE org_id = ${ORG_ID}`;
  let nextNum = maxRow.max_num + 1;

  // Get existing shopify_order_ids to skip
  const existing = await sql`SELECT shopify_order_id FROM orders WHERE org_id = ${ORG_ID}`;
  const existingIds = new Set(existing.map(r => r.shopify_order_id));
  console.log(`   ${existingIds.size} orders already in DB, syncing new ones...`);

  while (true) {
    let url;
    const SYNC_FROM = "2026-06-01T00:00:00+03:00";
    if (pageInfo) {
      url = `https://${SHOPIFY_DOMAIN}/admin/api/2024-10/orders.json?limit=250&page_info=${pageInfo}`;
    } else {
      url = `https://${SHOPIFY_DOMAIN}/admin/api/2024-10/orders.json?limit=250&status=any&created_at_min=${SYNC_FROM}&updated_at_min=${SYNC_FROM}`;
    }

    const res = await shopifyFetch(url);
    const data = await res.json();
    const orders = data.orders;
    if (!orders.length) break;

    for (const o of orders) {
      const sid = String(o.id);

      if (existingIds.has(sid)) {
        // Update existing order
        await sql`
          UPDATE orders SET
            financial_status = ${o.financial_status},
            fulfillment_status = ${o.fulfillment_status},
            updated_at = now()
          WHERE org_id = ${ORG_ID} AND shopify_order_id = ${sid}
        `;
        total++;
        continue;
      }

      const customer = o.customer;
      const customerName = customer ? `${customer.first_name || ""} ${customer.last_name || ""}`.trim() : null;

      const [order] = await sql`
        INSERT INTO orders (org_id, shopify_order_id, nova_os_number, order_number, status, financial_status, fulfillment_status,
          customer_name, customer_email, customer_phone,
          total_price, subtotal_price, total_discounts, total_shipping, currency, placed_at)
        VALUES (
          ${ORG_ID}, ${sid}, ${nextNum}, ${String(o.order_number)}, ${"open"},
          ${o.financial_status}, ${o.fulfillment_status},
          ${customerName}, ${customer?.email || null}, ${customer?.phone || null},
          ${o.total_price}, ${o.subtotal_price}, ${o.total_discounts},
          ${o.total_shipping_price_set?.shop_money?.amount || "0"}, ${o.currency},
          ${new Date(o.created_at)}
        )
        ON CONFLICT (org_id, shopify_order_id) DO NOTHING
        RETURNING id
      `;

      if (order) {
        nextNum++;
        existingIds.add(sid);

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
          const refundAmount = refund.refund_line_items?.reduce((sum, rli) => sum + Number(rli.subtotal), 0) || 0;
          await sql`
            INSERT INTO refunds_returns (org_id, order_id, shopify_refund_id, reason, amount, status, refunded_at)
            VALUES (${ORG_ID}, ${order.id}, ${String(refund.id)}, ${refund.note || "No reason"}, ${String(refundAmount)}, ${"refunded"}, ${new Date(refund.created_at)})
            ON CONFLICT (org_id, shopify_refund_id) DO UPDATE SET
              amount = EXCLUDED.amount, status = EXCLUDED.status
          `;
        }
      }

      total++;
    }

    pageInfo = parseNextPageInfo(res.headers.get("link"));
    if (!pageInfo) break;

    process.stdout.write(`   ${total} orders processed...\r`);
  }
  console.log(`   ✓ ${total} orders processed (NOS-0001 through NOS-${String(nextNum - 1).padStart(4, "0")})`);
}

// ─── Bosta ──────────────────────────────────────────────────────

// Bosta shipping rate zones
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
  cairo_giza:   { send: 62.7, exchange: 79.8, customer_return_pickup: 74.1, return_to_origin: 34.2 },
  alex_behira:  { send: 67.3, exchange: 84.4, customer_return_pickup: 74.1, return_to_origin: 38.8 },
  delta_canal:  { send: 75.2, exchange: 92.3, customer_return_pickup: 74.1, return_to_origin: 46.7 },
  near_upper:   { send: 90.1, exchange: 107.2, customer_return_pickup: 74.1, return_to_origin: 61.6 },
  far_upper:    { send: 102.6, exchange: 119.7, customer_return_pickup: 74.1, return_to_origin: 74.1 },
  north_coast:  { send: 107.2, exchange: 124.3, customer_return_pickup: 74.1, return_to_origin: 78.7 },
  sinai:        { send: 127.7, exchange: 144.8, customer_return_pickup: 74.1, return_to_origin: 99.2 },
};

function calcShippingCost(city, shipmentType) {
  const zone = CITY_ZONE[city];
  if (!zone) return 0;
  const rates = ZONE_RATES[zone];
  return rates[shipmentType] || rates.send || 0;
}

function mapBostaStatus(stateCode, typeCode) {
  // State 45 = delivered to customer, 46 = delivered back to business (return/exchange)
  const statusMap = {
    10: "pending",
    21: "picked_up",
    22: "in_transit",
    24: "in_transit",
    30: "in_transit",
    41: "in_transit",
    45: "delivered",
    46: "returned",
    48: "cancelled",
    100: "cancelled",
  };
  return statusMap[stateCode] || "pending";
}

function mapBostaType(typeCode) {
  const typeMap = {
    10: "send",
    20: "return_to_origin",
    25: "customer_return_pickup",
    30: "exchange",
  };
  return typeMap[typeCode] || "send";
}

async function bostaFetch(url, retries = 3) {
  for (let attempt = 0; attempt < retries; attempt++) {
    try {
      const res = await fetch(url, {
        headers: { Authorization: BOSTA_KEY },
      });

      if (res.status === 429) {
        console.log("   ⏳ Bosta rate limited, waiting 5s...");
        await sleep(5000);
        continue;
      }

      if (!res.ok) throw new Error(`Bosta ${res.status}`);
      return await res.json();
    } catch (err) {
      if (attempt < retries - 1) {
        console.log(`   ⚠ Bosta fetch error: ${err.message}, retrying (${attempt + 1}/${retries})...`);
        await sleep(2000);
      } else {
        throw err;
      }
    }
  }
}

async function syncBosta() {
  console.log("\n🚚 Syncing Bosta deliveries...");

  // Build lookup: shopify_order_id → orders.id
  const orderRows = await sql`SELECT id, shopify_order_id, order_number FROM orders WHERE org_id = ${ORG_ID}`;
  const orderByShopifyId = new Map();
  const orderByNumber = new Map();
  for (const r of orderRows) {
    orderByShopifyId.set(r.shopify_order_id, r.id);
    orderByNumber.set(`#${r.order_number}`, r.id);
  }
  console.log(`   ${orderRows.length} orders in DB for linking`);

  let total = 0;
  let linked = 0;
  let unlinked = 0;
  let skippedOld = 0;
  let page = 1;
  const CUTOFF = new Date("2026-06-01T00:00:00+03:00").getTime();

  while (true) {
    let data;
    try {
      data = await bostaFetch(`https://app.bosta.co/api/v0/deliveries?page=${page}&perPage=50`);
    } catch (err) {
      console.log(`   ⚠ Bosta API error on page ${page}: ${err.message}, stopping`);
      break;
    }

    const deliveries = data.deliveries || [];
    if (!deliveries.length) break;

    for (const d of deliveries) {
      // Skip shipments with no activity in June 2026
      const ca = d.createdAt ? new Date(d.createdAt).getTime() : Date.now();
      const ua = d.updatedAt ? new Date(d.updatedAt).getTime() : 0;
      const pa = d.pickupDate ? new Date(d.pickupDate).getTime() : 0;
      if (ca < CUTOFF) { skippedOld++; continue; }

      const trackingNumber = d.trackingNumber || d._id;
      const stateCode = d.state?.code ?? 10;
      const typeCode = d.type?.code ?? 10;
      const status = mapBostaStatus(stateCode, typeCode);
      const shipmentType = mapBostaType(typeCode);

      // Link to order via shopifyInfo.orderId or businessReference
      let orderId = null;
      if (d.shopifyInfo?.orderId) {
        orderId = orderByShopifyId.get(String(d.shopifyInfo.orderId)) || null;
      }
      if (!orderId && d.businessReference) {
        const ref = d.businessReference.replace(/^wcky1m-jx:/, "");
        orderId = orderByNumber.get(ref) || null;
      }

      if (orderId) linked++;
      else unlinked++;

      const deliveryTime = d.state?.deliveryTime || d.state?.delivering?.time || null;
      const pickupTime = d.state?.pickedUpTime || d.pickupDate || null;
      const receiverName = d.receiver?.fullName || null;
      const receiverPhone = d.receiver?.phone || null;
      const dropoffCity = d.dropOffAddress?.city?.name || null;
      const dropoffAddr = d.dropOffAddress?.firstLine || null;
      const shippingCost = calcShippingCost(dropoffCity, shipmentType);

      await sql`
        INSERT INTO shipments (
          org_id, order_id, bosta_tracking_number, bosta_delivery_id,
          status, shipment_type, bosta_state_code, bosta_state_value,
          cod_amount, cod_collected, shipping_cost,
          receiver_name, receiver_phone, dropoff_city, dropoff_address,
          business_reference, attempts_count,
          shipped_at, delivered_at, bosta_created_at
        ) VALUES (
          ${ORG_ID}, ${orderId}, ${trackingNumber}, ${d._id || null},
          ${status}, ${shipmentType}, ${stateCode}, ${d.state?.value || null},
          ${String(d.cod || 0)}, ${String(d.collectedAmount || 0)}, ${String(shippingCost)},
          ${receiverName}, ${receiverPhone}, ${dropoffCity}, ${dropoffAddr},
          ${d.businessReference || null}, ${d.attemptsCount || 0},
          ${pickupTime ? new Date(pickupTime) : null},
          ${status === "delivered" && deliveryTime ? new Date(deliveryTime) : null},
          ${d.createdAt ? new Date(d.createdAt) : null}
        )
        ON CONFLICT (org_id, bosta_tracking_number) DO UPDATE SET
          status = EXCLUDED.status,
          shipment_type = EXCLUDED.shipment_type,
          bosta_state_code = EXCLUDED.bosta_state_code,
          bosta_state_value = EXCLUDED.bosta_state_value,
          cod_collected = EXCLUDED.cod_collected,
          shipping_cost = EXCLUDED.shipping_cost,
          receiver_name = EXCLUDED.receiver_name,
          receiver_phone = EXCLUDED.receiver_phone,
          dropoff_city = EXCLUDED.dropoff_city,
          dropoff_address = EXCLUDED.dropoff_address,
          business_reference = EXCLUDED.business_reference,
          attempts_count = EXCLUDED.attempts_count,
          delivered_at = EXCLUDED.delivered_at,
          order_id = COALESCE(EXCLUDED.order_id, shipments.order_id),
          bosta_created_at = COALESCE(EXCLUDED.bosta_created_at, shipments.bosta_created_at),
          updated_at = now()
      `;
      total++;
    }

    if (deliveries.length < 50) break;
    page++;
    if (page % 10 === 0) {
      process.stdout.write(`   ${total} shipments (page ${page})...\r`);
    }
    await sleep(300);
  }
  console.log(`   ✓ ${total} shipments synced (${linked} linked, ${unlinked} unlinked, ${skippedOld} skipped pre-June)`);
}

// ─── Main ───────────────────────────────────────────────────────

async function main() {
  console.log("═══════════════════════════════════════════");
  console.log("  Nova OS — Full Data Sync");
  console.log("═══════════════════════════════════════════");

  const startTime = Date.now();

  await syncProducts();
  await syncOrders();
  await syncBosta();

  const [counts] = await sql`
    SELECT
      (SELECT count(*) FROM products WHERE org_id = ${ORG_ID}) as products,
      (SELECT count(*) FROM variants WHERE org_id = ${ORG_ID}) as variants,
      (SELECT count(*) FROM orders WHERE org_id = ${ORG_ID}) as orders,
      (SELECT count(*) FROM order_line_items WHERE org_id = ${ORG_ID}) as line_items,
      (SELECT count(*) FROM shipments WHERE org_id = ${ORG_ID}) as shipments,
      (SELECT count(*) FROM refunds_returns WHERE org_id = ${ORG_ID}) as refunds
  `;

  const elapsed = ((Date.now() - startTime) / 1000).toFixed(1);

  console.log("\n═══════════════════════════════════════════");
  console.log(`  SYNC COMPLETE (${elapsed}s)`);
  console.log("═══════════════════════════════════════════");
  console.log(`  Products:    ${counts.products}`);
  console.log(`  Variants:    ${counts.variants}`);
  console.log(`  Orders:      ${counts.orders}`);
  console.log(`  Line Items:  ${counts.line_items}`);
  console.log(`  Shipments:   ${counts.shipments}`);
  console.log(`  Refunds:     ${counts.refunds}`);
  console.log("═══════════════════════════════════════════\n");

  await sql.end();
}

main().catch((err) => {
  console.error("Fatal:", err);
  process.exit(1);
});
