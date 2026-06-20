// ---------------------------------------------------------------------------
// Mock data for analytics pages
// All monetary values are in EGP
// ---------------------------------------------------------------------------

import { subDays, format } from "date-fns";

// Helpers -------------------------------------------------------------------

function generateDailyData(days: number) {
  const today = new Date();
  return Array.from({ length: days }, (_, i) => {
    const date = subDays(today, days - 1 - i);
    return {
      date: format(date, "yyyy-MM-dd"),
      label: format(date, "MMM dd"),
    };
  });
}

const days7 = generateDailyData(7);

// KPI values ----------------------------------------------------------------

export const dashboardKpis = {
  row1: [
    { title: "Total Revenue", value: "EGP 127,450", change: 12.3, trend: "up" as const },
    { title: "Total Orders", value: "1,247", change: 8.7, trend: "up" as const },
    { title: "Net Profit", value: "EGP 34,200", change: 15.1, trend: "up" as const },
  ],
  row2: [
    { title: "Ad Spend", value: "EGP 18,500", change: -3.2, trend: "down" as const },
    { title: "ROAS", value: "4.2x", change: 0.3, trend: "up" as const },
    { title: "Total Marketing", value: "EGP 24,800", change: 5.6, trend: "up" as const },
    { title: "Delivery Rate", value: "94.2%", change: 1.1, trend: "up" as const },
  ],
};

// Revenue & Ad Spend chart --------------------------------------------------

export const revenueAdSpendData = days7.map((d, i) => ({
  date: d.label,
  revenue: [15200, 18400, 17800, 21300, 19600, 16900, 18250][i],
  adSpend: [2400, 2800, 2600, 3100, 2700, 2500, 2400][i],
}));

// Orders chart (stacked bar) ------------------------------------------------

export const ordersChartData = days7.map((d, i) => ({
  date: d.label,
  fulfilled: [142, 168, 155, 190, 175, 148, 162][i],
  unfulfilled: [12, 18, 10, 22, 15, 9, 14][i],
  partial: [5, 8, 6, 10, 7, 4, 6][i],
}));

// Meta Ads Performance ------------------------------------------------------

export const roasChartData = days7.map((d, i) => ({
  date: d.label,
  roas: [3.8, 4.1, 3.9, 4.5, 4.3, 4.0, 4.2][i],
}));

export const topCampaigns = [
  { name: "Summer Collection - Conversions", spend: 6200, purchases: 89, roas: 5.2 },
  { name: "Ramadan Sale - Traffic", spend: 4800, purchases: 64, roas: 4.1 },
  { name: "New Arrivals - Reach", spend: 3500, purchases: 38, roas: 3.4 },
];

// Shipping Overview ---------------------------------------------------------

export const shippingData = [
  { name: "Delivered", value: 845, color: "#22c55e" },
  { name: "In Transit", value: 218, color: "#3b82f6" },
  { name: "Pending", value: 124, color: "#9ca3af" },
  { name: "Returned", value: 60, color: "#ef4444" },
];

export const codCollectionRate = 78; // percentage collected

// P&L Waterfall -------------------------------------------------------------

export const waterfallData = [
  { name: "Revenue", value: 127450, type: "positive" as const },
  { name: "COGS", value: -52800, type: "negative" as const },
  { name: "Shipping", value: -15200, type: "negative" as const },
  { name: "Marketing", value: -24800, type: "negative" as const },
  { name: "Operating", value: -450, type: "negative" as const },
  { name: "Net Profit", value: 34200, type: "total" as const },
];

// Ads page KPIs -------------------------------------------------------------

export const adsKpis = [
  { title: "Total Spend", value: "EGP 18,500", change: -3.2, trend: "down" as const },
  { title: "Total Purchases", value: "285", change: 12.4, trend: "up" as const },
  { title: "Overall ROAS", value: "4.2x", change: 7.1, trend: "up" as const },
  { title: "Avg CPC", value: "EGP 3.45", change: -8.2, trend: "down" as const },
];

// Ads campaigns table -------------------------------------------------------

export interface Campaign {
  id: string;
  name: string;
  status: "active" | "paused";
  spend: number;
  impressions: number;
  clicks: number;
  ctr: number;
  purchases: number;
  roas: number;
  dailySpend: number[];
}

export const campaignsData: Campaign[] = [
  {
    id: "c1",
    name: "Summer Collection - Conversions",
    status: "active",
    spend: 6200,
    impressions: 184000,
    clicks: 5520,
    ctr: 3.0,
    purchases: 89,
    roas: 5.2,
    dailySpend: [820, 910, 880, 950, 900, 870, 870],
  },
  {
    id: "c2",
    name: "Ramadan Sale - Traffic",
    status: "active",
    spend: 4800,
    impressions: 312000,
    clicks: 9360,
    ctr: 3.0,
    purchases: 64,
    roas: 4.1,
    dailySpend: [650, 720, 690, 710, 680, 670, 680],
  },
  {
    id: "c3",
    name: "New Arrivals - Reach",
    status: "active",
    spend: 3500,
    impressions: 420000,
    clicks: 8400,
    ctr: 2.0,
    purchases: 38,
    roas: 3.4,
    dailySpend: [480, 520, 500, 510, 490, 500, 500],
  },
  {
    id: "c4",
    name: "Leather Bags - Retargeting",
    status: "paused",
    spend: 2200,
    impressions: 95000,
    clicks: 2850,
    ctr: 3.0,
    purchases: 18,
    roas: 2.1,
    dailySpend: [380, 350, 320, 300, 290, 280, 280],
  },
  {
    id: "c5",
    name: "Clearance - Broad",
    status: "active",
    spend: 1200,
    impressions: 156000,
    clicks: 3120,
    ctr: 2.0,
    purchases: 8,
    roas: 1.5,
    dailySpend: [200, 180, 170, 160, 170, 160, 160],
  },
  {
    id: "c6",
    name: "Brand Awareness - Video",
    status: "paused",
    spend: 600,
    impressions: 280000,
    clicks: 1400,
    ctr: 0.5,
    purchases: 2,
    roas: 0.6,
    dailySpend: [120, 100, 90, 80, 70, 80, 60],
  },
];

// Ads spend vs revenue chart ------------------------------------------------

export const adsSpendRevenueData = days7.map((d, i) => ({
  date: d.label,
  adSpend: [2400, 2800, 2600, 3100, 2700, 2500, 2400][i],
  purchaseValue: [9800, 11200, 10400, 13500, 11800, 10200, 10550][i],
}));

// Products performance ------------------------------------------------------

export interface Product {
  id: string;
  name: string;
  unitsSold: number;
  revenue: number;
  cogs: number;
  grossMargin: number;
  returnRate: number;
}

export const productsData: Product[] = [
  { id: "p1", name: "Classic Cotton T-Shirt", unitsSold: 342, revenue: 51300, cogs: 17100, grossMargin: 66.7, returnRate: 2.1 },
  { id: "p2", name: "Summer Linen Dress", unitsSold: 186, revenue: 37200, cogs: 14880, grossMargin: 60.0, returnRate: 4.3 },
  { id: "p3", name: "Leather Crossbody Bag", unitsSold: 124, revenue: 24800, cogs: 11160, grossMargin: 55.0, returnRate: 1.8 },
  { id: "p4", name: "Slim Fit Chinos", unitsSold: 98, revenue: 14700, cogs: 5880, grossMargin: 60.0, returnRate: 5.2 },
  { id: "p5", name: "Floral Maxi Skirt", unitsSold: 87, revenue: 10440, cogs: 4698, grossMargin: 55.0, returnRate: 3.4 },
  { id: "p6", name: "Canvas Sneakers", unitsSold: 76, revenue: 11400, cogs: 5700, grossMargin: 50.0, returnRate: 6.1 },
  { id: "p7", name: "Silk Scarf", unitsSold: 65, revenue: 4550, cogs: 1820, grossMargin: 60.0, returnRate: 1.2 },
  { id: "p8", name: "Denim Jacket", unitsSold: 54, revenue: 13500, cogs: 8100, grossMargin: 40.0, returnRate: 3.7 },
  { id: "p9", name: "Embroidered Kaftan", unitsSold: 43, revenue: 8600, cogs: 5160, grossMargin: 40.0, returnRate: 2.5 },
  { id: "p10", name: "Straw Beach Tote", unitsSold: 38, revenue: 3800, cogs: 2660, grossMargin: 30.0, returnRate: 1.0 },
];
