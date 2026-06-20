import type {
  BostaDelivery,
  BostaAnalytics,
  BostaTransaction,
  BostaPickupRequest,
  BostaPickup,
} from "./types.js";

const BASE_URL = "https://app.bosta.co/api/v2";

export class BostaClient {
  constructor(private readonly apiKey: string) {}

  private async request<T>(
    method: string,
    path: string,
    body?: unknown
  ): Promise<T> {
    const res = await fetch(`${BASE_URL}${path}`, {
      method,
      headers: {
        Authorization: this.apiKey,
        "Content-Type": "application/json",
      },
      body: body ? JSON.stringify(body) : undefined,
    });

    if (!res.ok) {
      throw new Error(`Bosta API ${res.status}: ${await res.text()}`);
    }

    return res.json() as Promise<T>;
  }

  async getDelivery(trackingNumber: string): Promise<BostaDelivery> {
    return this.request<BostaDelivery>(
      "GET",
      `/deliveries/business/${trackingNumber}`
    );
  }

  async getAnalytics(): Promise<BostaAnalytics> {
    return this.request<BostaAnalytics>(
      "GET",
      "/deliveries/analytics/total-deliveries"
    );
  }

  async getTransactions(businessId: string): Promise<BostaTransaction[]> {
    const data = await this.request<{ list: BostaTransaction[] }>(
      "GET",
      `/businesses/${businessId}/transactions`
    );
    return data.list;
  }

  async printAwb(trackingNumbers: string[]): Promise<Buffer> {
    const res = await fetch(`${BASE_URL}/deliveries/mass-awb`, {
      method: "POST",
      headers: {
        Authorization: this.apiKey,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ trackingNumbers }),
    });

    if (!res.ok) {
      throw new Error(`Bosta AWB ${res.status}: ${await res.text()}`);
    }

    return Buffer.from(await res.arrayBuffer());
  }

  async createPickup(data: BostaPickupRequest): Promise<BostaPickup> {
    return this.request<BostaPickup>("POST", "/pickups", data);
  }

  async getPickup(id: string): Promise<BostaPickup> {
    return this.request<BostaPickup>("GET", `/pickups/${id}`);
  }
}
