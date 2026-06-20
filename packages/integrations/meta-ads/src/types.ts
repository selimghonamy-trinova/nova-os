export interface MetaCampaignPayload {
  id: string;
  name: string;
  status: string;
  objective: string;
}

export interface MetaInsightPayload {
  campaign_id: string;
  date_start: string;
  impressions: string;
  clicks: string;
  spend: string;
  cpc: string;
  cpm: string;
  ctr: string;
  actions?: { action_type: string; value: string }[];
  action_values?: { action_type: string; value: string }[];
}
