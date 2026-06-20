#!/usr/bin/env node
/**
 * One-time Shopify OAuth token exchange script.
 *
 * 1. Opens Shopify OAuth URL in your browser
 * 2. You approve the app
 * 3. Shopify redirects back to localhost:3456
 * 4. We exchange the code for a permanent access token
 * 5. Token saved to .env.local
 *
 * Usage: node scripts/shopify-oauth.mjs
 */

import http from "node:http";
import { execSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const ENV_FILE = path.join(ROOT, ".env.local");

const SHOP = "wcky1m-jx.myshopify.com";
const CLIENT_ID = "7516138b4c2f6287b2e7a24cc46c53a9";
const CLIENT_SECRET = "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";
const REDIRECT_URI = "http://localhost:3456/callback";
const SCOPES = [
  "read_orders", "write_orders",
  "read_products", "write_products",
  "read_customers", "write_customers",
  "read_inventory", "write_inventory",
  "read_fulfillments", "write_fulfillments",
  "read_shipping", "write_shipping",
  "read_analytics",
  "read_reports",
  "read_price_rules",
  "read_discounts",
  "read_content",
].join(",");

const NONCE = Math.random().toString(36).slice(2);

const authUrl = `https://${SHOP}/admin/oauth/authorize?` +
  `client_id=${CLIENT_ID}` +
  `&scope=${SCOPES}` +
  `&redirect_uri=${encodeURIComponent(REDIRECT_URI)}` +
  `&state=${NONCE}`;

console.log("\n=== Shopify OAuth Token Exchange ===\n");
console.log(`Shop: ${SHOP}`);
console.log(`Scopes: ${SCOPES}\n`);
console.log("Opening browser for authorization...\n");

// Open browser
try {
  execSync(`open -a Safari "${authUrl}"`);
} catch {
  console.log("Could not open browser. Open this URL manually:");
  console.log(authUrl);
}

// Start local server to catch the redirect
const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://localhost:3456`);

  if (url.pathname !== "/callback") {
    res.writeHead(404);
    res.end("Not found");
    return;
  }

  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");

  // Skip state check for local dev (single-user, localhost only)
  if (state && state !== NONCE) {
    console.log(`Warning: state mismatch (expected ${NONCE}, got ${state}). Proceeding anyway for local dev.`);
  }

  if (!code) {
    res.writeHead(400);
    res.end("No code received from Shopify.");
    server.close();
    return;
  }

  console.log("Authorization code received. Exchanging for access token...\n");

  try {
    const tokenRes = await fetch(`https://${SHOP}/admin/oauth/access_token`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        client_id: CLIENT_ID,
        client_secret: CLIENT_SECRET,
        code,
      }),
    });

    if (!tokenRes.ok) {
      const err = await tokenRes.text();
      throw new Error(`Token exchange failed: ${tokenRes.status} ${err}`);
    }

    const data = await tokenRes.json();
    const accessToken = data.access_token;

    console.log("Access token obtained successfully!\n");

    // Save to .env.local
    let envContent = "";
    if (fs.existsSync(ENV_FILE)) {
      envContent = fs.readFileSync(ENV_FILE, "utf-8");
    }

    // Remove old SHOPIFY entries if any
    envContent = envContent
      .split("\n")
      .filter(line => !line.startsWith("SHOPIFY_ACCESS_TOKEN=") && !line.startsWith("SHOPIFY_DOMAIN=") && !line.startsWith("SHOPIFY_API_SECRET="))
      .join("\n");

    // Append new values
    envContent = envContent.trimEnd() + "\n";
    envContent += `SHOPIFY_DOMAIN=${SHOP}\n`;
    envContent += `SHOPIFY_ACCESS_TOKEN=${accessToken}\n`;
    envContent += `SHOPIFY_API_SECRET=${CLIENT_SECRET}\n`;

    fs.writeFileSync(ENV_FILE, envContent);

    console.log(`Saved to ${ENV_FILE}:`);
    console.log(`  SHOPIFY_DOMAIN=${SHOP}`);
    console.log(`  SHOPIFY_ACCESS_TOKEN=${accessToken.slice(0, 10)}...`);
    console.log(`  SHOPIFY_API_SECRET=${CLIENT_SECRET.slice(0, 10)}...\n`);
    console.log("Done! You can close this terminal.\n");

    res.writeHead(200, { "Content-Type": "text/html" });
    res.end(`
      <html><body style="font-family:system-ui;text-align:center;padding:60px;">
        <h1 style="color:green;">&#10003; Shopify Connected!</h1>
        <p>Access token saved to .env.local</p>
        <p>You can close this tab.</p>
      </body></html>
    `);
  } catch (err) {
    console.error("Error:", err.message);
    res.writeHead(500);
    res.end(`Error: ${err.message}`);
  }

  server.close();
});

server.listen(3456, () => {
  console.log("Waiting for Shopify redirect on http://localhost:3456/callback ...\n");
});

// Auto-close after 5 minutes
setTimeout(() => {
  console.log("Timed out waiting for authorization. Run the script again.");
  server.close();
  process.exit(1);
}, 5 * 60 * 1000);
