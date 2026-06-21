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
      const [product] = await sql`
        INSERT INTO products (org_id, shopify_product_id, title, status, vendor, product_type)
        VALUES (${ORG_ID}, ${String(p.id)}, ${p.title}, ${p.status}, ${p.vendor}, ${p.product_type})
        ON CONFLICT (org_id, shopify_product_id) DO UPDATE SET
          title = EXCLUDED.title, status = EXCLUDED.status, vendor = EXCLUDED.vendor,
          product_type = EXCLUDED.product_type, updated_at = now()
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
    if (pageInfo) {
      url = `https://${SHOPIFY_DOMAIN}/admin/api/2024-10/orders.json?limit=250&page_info=${pageInfo}`;
    } else {
      url = `https://${SHOPIFY_DOMAIN}/admin/api/2024-10/orders.json?limit=250&status=any`;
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
            ON CONFLICT DO NOTHING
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

async function syncBosta() {
  console.log("\n🚚 Syncing Bosta deliveries...");
  let total = 0;
  let page = 1;

  // We need at least one order to link shipments to
  const [firstOrder] = await sql`SELECT id FROM orders WHERE org_id = ${ORG_ID} ORDER BY placed_at DESC LIMIT 1`;
  if (!firstOrder) {
    console.log("   ⚠ No orders in DB, skipping Bosta sync");
    return;
  }

  while (true) {
    const res = await fetch(`https://app.bosta.co/api/v2/deliveries?pageNumber=${page}&pageSize=200`, {
      headers: { Authorization: BOSTA_KEY },
    });

    if (!res.ok) {
      if (res.status === 429) {
        console.log("   ⏳ Bosta rate limited, waiting 5s...");
        await sleep(5000);
        continue;
      }
      console.log(`   ⚠ Bosta API returned ${res.status}, stopping`);
      break;
    }

    const data = await res.json();
    const deliveries = data.data?.list || data.list || [];
    if (!deliveries.length) break;

    for (const d of deliveries) {
      const trackingNumber = d.trackingNumber || d._id;
      const stateCode = String(d.state?.code || "");
      const statusMap = {
        "10": "pending", "20": "picked_up", "30": "in_transit",
        "41": "in_transit", "45": "delivered", "46": "returned", "49": "cancelled",
      };
      const status = statusMap[stateCode] || "pending";

      await sql`
        INSERT INTO shipments (org_id, order_id, bosta_tracking_number, bosta_delivery_id, status,
          cod_amount, cod_collected, shipped_at, delivered_at)
        VALUES (
          ${ORG_ID}, ${firstOrder.id}, ${trackingNumber}, ${d._id || null}, ${status},
          ${String(d.cod || 0)}, ${String(d.collectedAmount || 0)},
          ${d.pickupDate ? new Date(d.pickupDate) : null},
          ${status === "delivered" && d.deliveryDate ? new Date(d.deliveryDate) : null}
        )
        ON CONFLICT (org_id, bosta_tracking_number) DO UPDATE SET
          status = EXCLUDED.status, cod_collected = EXCLUDED.cod_collected,
          delivered_at = EXCLUDED.delivered_at, updated_at = now()
      `;
      total++;
    }

    if (deliveries.length < 200) break;
    page++;
    process.stdout.write(`   ${total} shipments (page ${page})...\r`);
    await sleep(500); // Be nice to Bosta API
  }
  console.log(`   ✓ ${total} shipments synced`);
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
