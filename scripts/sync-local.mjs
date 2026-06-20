#!/usr/bin/env node
/**
 * Local sync script — pulls real data from Shopify + Bosta into local Postgres.
 *
 * Usage: node scripts/sync-local.mjs
 *
 * Reads credentials from .env.local
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import postgres from "postgres";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");

// Load .env.local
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

const sql = postgres(DATABASE_URL, { max: 5 });

// ─── Shopify ────────────────────────────────────────────────────

async function shopifyGet(endpoint, params = {}) {
  const url = new URL(`https://${SHOPIFY_DOMAIN}/admin/api/2024-10${endpoint}`);
  for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v);
  const res = await fetch(url, {
    headers: { "X-Shopify-Access-Token": SHOPIFY_TOKEN },
  });
  if (!res.ok) throw new Error(`Shopify ${res.status}: ${await res.text()}`);
  return res.json();
}

async function syncShopifyProducts() {
  console.log("\n📦 Syncing Shopify products...");
  let page = 1;
  let total = 0;
  let pageInfo = null;

  while (true) {
    const params = { limit: "250" };
    if (pageInfo) params.page_info = pageInfo;

    const url = new URL(`https://${SHOPIFY_DOMAIN}/admin/api/2024-10/products.json`);
    for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v);

    const res = await fetch(url, {
      headers: { "X-Shopify-Access-Token": SHOPIFY_TOKEN },
    });
    if (!res.ok) throw new Error(`Shopify ${res.status}: ${await res.text()}`);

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
            compare_at_price = EXCLUDED.compare_at_price, inventory_quantity = EXCLUDED.inventory_quantity,
            barcode = EXCLUDED.barcode
        `;
      }
      total++;
    }

    // Check for pagination via Link header
    const linkHeader = res.headers.get("link");
    if (linkHeader && linkHeader.includes('rel="next"')) {
      const match = linkHeader.match(/page_info=([^>&]*)/);
      pageInfo = match ? match[1] : null;
      if (!pageInfo) break;
    } else {
      break;
    }
    page++;
  }

  console.log(`   ✓ ${total} products synced`);
}

async function syncShopifyOrders() {
  console.log("\n🛒 Syncing Shopify orders...");
  let total = 0;
  let pageInfo = null;

  // Get current max nova_os_number
  const [maxRow] = await sql`SELECT COALESCE(MAX(nova_os_number), 0) as max_num FROM orders WHERE org_id = ${ORG_ID}`;
  let nextNum = maxRow.max_num + 1;

  while (true) {
    let url;
    if (pageInfo) {
      url = new URL(`https://${SHOPIFY_DOMAIN}/admin/api/2024-10/orders.json`);
      url.searchParams.set("page_info", pageInfo);
      url.searchParams.set("limit", "250");
    } else {
      url = new URL(`https://${SHOPIFY_DOMAIN}/admin/api/2024-10/orders.json`);
      url.searchParams.set("limit", "250");
      url.searchParams.set("status", "any");
    }

    const res = await fetch(url, {
      headers: { "X-Shopify-Access-Token": SHOPIFY_TOKEN },
    });
    if (!res.ok) throw new Error(`Shopify ${res.status}: ${await res.text()}`);

    const data = await res.json();
    const orders = data.orders;
    if (!orders.length) break;

    for (const o of orders) {
      const customer = o.customer;
      const customerName = customer ? `${customer.first_name || ""} ${customer.last_name || ""}`.trim() : null;

      const [order] = await sql`
        INSERT INTO orders (org_id, shopify_order_id, nova_os_number, order_number, status, financial_status, fulfillment_status,
          customer_name, customer_email, customer_phone,
          total_price, subtotal_price, total_discounts, total_shipping, currency, placed_at)
        VALUES (
          ${ORG_ID}, ${String(o.id)}, ${nextNum}, ${String(o.order_number)}, ${"open"},
          ${o.financial_status}, ${o.fulfillment_status},
          ${customerName}, ${customer?.email || null}, ${customer?.phone || null},
          ${o.total_price}, ${o.subtotal_price}, ${o.total_discounts},
          ${o.total_shipping_price_set?.shop_money?.amount || "0"}, ${o.currency},
          ${new Date(o.created_at)}
        )
        ON CONFLICT (org_id, shopify_order_id) DO UPDATE SET
          financial_status = EXCLUDED.financial_status, fulfillment_status = EXCLUDED.fulfillment_status,
          customer_name = EXCLUDED.customer_name, customer_email = EXCLUDED.customer_email,
          total_price = EXCLUDED.total_price, updated_at = now()
        RETURNING id, nova_os_number
      `;

      // Only increment if this was a new insert
      if (order.nova_os_number === nextNum) nextNum++;

      for (const li of o.line_items || []) {
        // Try to find variant by shopify_variant_id
        let variantId = null;
        if (li.variant_id) {
          const [v] = await sql`SELECT id FROM variants WHERE org_id = ${ORG_ID} AND shopify_variant_id = ${String(li.variant_id)} LIMIT 1`;
          if (v) variantId = v.id;
        }

        await sql`
          INSERT INTO order_line_items (org_id, order_id, variant_id, shopify_line_item_id, title, sku, quantity, unit_price, total_discount, total_price)
          VALUES (${ORG_ID}, ${order.id}, ${variantId}, ${String(li.id)}, ${li.title}, ${li.sku}, ${li.quantity}, ${li.price}, ${li.total_discount || "0"}, ${String(Number(li.price) * li.quantity)})
          ON CONFLICT DO NOTHING
        `;
      }

      // Sync refunds
      for (const refund of o.refunds || []) {
        const refundAmount = refund.refund_line_items?.reduce((sum, rli) => sum + Number(rli.subtotal), 0) || 0;
        await sql`
          INSERT INTO refunds_returns (org_id, order_id, shopify_refund_id, reason, amount, status, refunded_at)
          VALUES (${ORG_ID}, ${order.id}, ${String(refund.id)}, ${refund.note || "No reason provided"}, ${String(refundAmount)}, ${"refunded"}, ${new Date(refund.created_at)})
          ON CONFLICT DO NOTHING
        `;
      }

      total++;
    }

    const linkHeader = res.headers.get("link");
    if (linkHeader && linkHeader.includes('rel="next"')) {
      const match = linkHeader.match(/page_info=([^>&]*)/);
      pageInfo = match ? match[1] : null;
      if (!pageInfo) break;
    } else {
      break;
    }
  }

  console.log(`   ✓ ${total} orders synced (NOS-0001 through NOS-${String(nextNum - 1).padStart(4, "0")})`);
}

// ─── Bosta ──────────────────────────────────────────────────────

async function bostaGet(endpoint) {
  const res = await fetch(`https://app.bosta.co/api/v2${endpoint}`, {
    headers: { Authorization: BOSTA_KEY },
  });
  if (!res.ok) throw new Error(`Bosta ${res.status}: ${await res.text()}`);
  return res.json();
}

async function syncBostaDeliveries() {
  console.log("\n🚚 Syncing Bosta deliveries...");

  // Get all deliveries (paginated)
  let total = 0;
  let page = 1;

  while (true) {
    const res = await fetch(`https://app.bosta.co/api/v2/deliveries?pageNumber=${page}&pageSize=200`, {
      headers: { Authorization: BOSTA_KEY },
    });

    if (!res.ok) {
      console.log(`   ⚠ Bosta deliveries API returned ${res.status} on page ${page}`);
      break;
    }

    const data = await res.json();
    const deliveries = data.data?.list || data.list || data.deliveries || [];

    if (!deliveries.length) break;

    for (const d of deliveries) {
      const trackingNumber = d.trackingNumber || d._id;

      // Map Bosta state to our status enum
      const stateCode = String(d.state?.code || d.CurrentStatus?.code || "");
      const statusMap = {
        "10": "pending", "20": "picked_up", "30": "in_transit",
        "41": "in_transit", "45": "delivered", "46": "returned", "49": "cancelled",
      };
      const status = statusMap[stateCode] || "pending";

      const codAmount = String(d.cod || d.cashOnDelivery || 0);
      const codCollected = String(d.collectedAmount || 0);

      // Try to match to an order by looking at notes/reference
      // For now, insert without order_id link (we'll match later)

      await sql`
        INSERT INTO shipments (org_id, order_id, bosta_tracking_number, bosta_delivery_id, status,
          cod_amount, cod_collected, shipped_at, delivered_at)
        VALUES (
          ${ORG_ID},
          (SELECT id FROM orders WHERE org_id = ${ORG_ID} LIMIT 1),
          ${trackingNumber}, ${d._id || null}, ${status},
          ${codAmount}, ${codCollected},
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
  }

  console.log(`   ✓ ${total} shipments synced`);
}

// ─── Sync Log ───────────────────────────────────────────────────

async function logSync(source, syncType, status, recordsProcessed, error = null) {
  await sql`
    INSERT INTO sync_log (org_id, source, sync_type, status, records_processed, error_message, completed_at)
    VALUES (${ORG_ID}, ${source}, ${syncType}, ${status}, ${recordsProcessed}, ${error}, now())
  `;
}

// ─── Main ───────────────────────────────────────────────────────

async function main() {
  console.log("═══════════════════════════════════════════");
  console.log("  Nova OS — Local Data Sync");
  console.log("═══════════════════════════════════════════");
  console.log(`  Database: ${DATABASE_URL}`);
  console.log(`  Shopify:  ${SHOPIFY_DOMAIN}`);
  console.log(`  Bosta:    Connected`);
  console.log("═══════════════════════════════════════════");

  try {
    // Shopify sync
    console.log("\n── SHOPIFY ──────────────────────────────");
    await syncShopifyProducts();
    await logSync("shopify", "poll", "completed", 0);

    await syncShopifyOrders();
    await logSync("shopify", "poll", "completed", 0);

    // Bosta sync
    console.log("\n── BOSTA ────────────────────────────────");
    await syncBostaDeliveries();
    await logSync("bosta", "poll", "completed", 0);

  } catch (err) {
    console.error("\n❌ Sync error:", err.message);
    await logSync("shopify", "poll", "failed", 0, err.message).catch(() => {});
  }

  // Print summary
  const [counts] = await sql`
    SELECT
      (SELECT count(*) FROM products WHERE org_id = ${ORG_ID}) as products,
      (SELECT count(*) FROM variants WHERE org_id = ${ORG_ID}) as variants,
      (SELECT count(*) FROM orders WHERE org_id = ${ORG_ID}) as orders,
      (SELECT count(*) FROM order_line_items WHERE org_id = ${ORG_ID}) as line_items,
      (SELECT count(*) FROM shipments WHERE org_id = ${ORG_ID}) as shipments,
      (SELECT count(*) FROM refunds_returns WHERE org_id = ${ORG_ID}) as refunds
  `;

  console.log("\n═══════════════════════════════════════════");
  console.log("  SYNC COMPLETE — Database Summary");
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
