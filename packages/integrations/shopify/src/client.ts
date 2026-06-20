import type { ShopifyOrderPayload, ShopifyProductPayload } from "./types.js";

export class ShopifyClient {
  constructor(
    private readonly domain: string,
    private readonly accessToken: string
  ) {}

  private async request<T>(path: string, params?: Record<string, string>): Promise<T> {
    const url = new URL(`https://${this.domain}/admin/api/2024-10${path}`);
    if (params) {
      for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v);
    }

    const res = await fetch(url, {
      headers: { "X-Shopify-Access-Token": this.accessToken, "Content-Type": "application/json" },
    });

    if (!res.ok) {
      throw new Error(`Shopify API ${res.status}: ${await res.text()}`);
    }

    return res.json() as Promise<T>;
  }

  async getOrders(since: Date): Promise<ShopifyOrderPayload[]> {
    const data = await this.request<{ orders: ShopifyOrderPayload[] }>("/orders.json", {
      created_at_min: since.toISOString(),
      status: "any",
      limit: "250",
    });
    return data.orders;
  }

  async getProducts(): Promise<ShopifyProductPayload[]> {
    const data = await this.request<{ products: ShopifyProductPayload[] }>("/products.json", {
      limit: "250",
    });
    return data.products;
  }
}
