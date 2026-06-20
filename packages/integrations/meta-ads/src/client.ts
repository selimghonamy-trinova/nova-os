import type { MetaCampaignPayload, MetaInsightPayload } from "./types.js";

const BASE_URL = "https://graph.facebook.com/v21.0";

export class MetaAdsClient {
  constructor(
    private readonly adAccountId: string,
    private readonly accessToken: string
  ) {}

  private async request<T>(path: string, params?: Record<string, string>): Promise<T> {
    const url = new URL(`${BASE_URL}${path}`);
    url.searchParams.set("access_token", this.accessToken);
    if (params) {
      for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v);
    }

    const res = await fetch(url);
    if (!res.ok) {
      throw new Error(`Meta API ${res.status}: ${await res.text()}`);
    }

    return res.json() as Promise<T>;
  }

  async getCampaigns(): Promise<MetaCampaignPayload[]> {
    const data = await this.request<{ data: MetaCampaignPayload[] }>(
      `/act_${this.adAccountId}/campaigns`,
      { fields: "id,name,status,objective" }
    );
    return data.data;
  }

  async getInsights(dateStart: string, dateEnd: string): Promise<MetaInsightPayload[]> {
    const data = await this.request<{ data: MetaInsightPayload[] }>(
      `/act_${this.adAccountId}/insights`,
      {
        level: "campaign",
        time_range: JSON.stringify({ since: dateStart, until: dateEnd }),
        fields: "campaign_id,impressions,clicks,spend,cpc,cpm,ctr,actions,action_values",
        time_increment: "1",
      }
    );
    return data.data;
  }
}
