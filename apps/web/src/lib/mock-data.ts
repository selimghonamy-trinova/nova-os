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

// ===========================================================================
// Orders mock data
// ===========================================================================

export interface MockLineItem {
  id: string;
  title: string;
  sku: string;
  quantity: number;
  unitPrice: string;
  totalPrice: string;
}

export interface MockOrder {
  id: string;
  orderNumber: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  placedAt: string;
  totalPrice: string;
  subtotalPrice: string;
  totalDiscounts: string;
  totalShipping: string;
  currency: string;
  status: string;
  financialStatus: string;
  fulfillmentStatus: string | null;
  shipmentStatus?: string;
  trackingNumber?: string;
  codAmount?: string;
  deliveryDate?: string;
  refund?: { reason: string; amount: string; date: string };
  lineItems: MockLineItem[];
}

export const mockOrders: MockOrder[] = [
  {
    id: "ord_001",
    orderNumber: "1001",
    customerName: "Ahmed Hassan",
    customerEmail: "ahmed.hassan@gmail.com",
    customerPhone: "+20 100 123 4567",
    placedAt: "2026-06-20T09:15:00Z",
    totalPrice: "1450.00",
    subtotalPrice: "1350.00",
    totalDiscounts: "0.00",
    totalShipping: "100.00",
    currency: "EGP",
    status: "open",
    financialStatus: "paid",
    fulfillmentStatus: "fulfilled",
    shipmentStatus: "delivered",
    trackingNumber: "EG20260618001",
    deliveryDate: "2026-06-19",
    lineItems: [
      { id: "li_001a", title: "Classic Cotton T-Shirt", sku: "CCT-WHT-M", quantity: 2, unitPrice: "250.00", totalPrice: "500.00" },
      { id: "li_001b", title: "Slim Fit Chinos", sku: "SFC-BLK-32", quantity: 1, unitPrice: "450.00", totalPrice: "450.00" },
      { id: "li_001c", title: "Silk Scarf", sku: "SS-RED-OS", quantity: 1, unitPrice: "400.00", totalPrice: "400.00" },
    ],
  },
  {
    id: "ord_002",
    orderNumber: "1002",
    customerName: "Sara Ibrahim",
    customerEmail: "sara.ibrahim@outlook.com",
    customerPhone: "+20 111 234 5678",
    placedAt: "2026-06-19T14:30:00Z",
    totalPrice: "780.00",
    subtotalPrice: "730.00",
    totalDiscounts: "50.00",
    totalShipping: "100.00",
    currency: "EGP",
    status: "open",
    financialStatus: "paid",
    fulfillmentStatus: "unfulfilled",
    shipmentStatus: "pending",
    lineItems: [
      { id: "li_002a", title: "Summer Linen Dress", sku: "SLD-BLU-S", quantity: 1, unitPrice: "550.00", totalPrice: "550.00" },
      { id: "li_002b", title: "Straw Beach Tote", sku: "SBT-NAT-OS", quantity: 1, unitPrice: "230.00", totalPrice: "230.00" },
    ],
  },
  {
    id: "ord_003",
    orderNumber: "1003",
    customerName: "Mohamed Farid",
    customerEmail: "m.farid@yahoo.com",
    customerPhone: "+20 122 345 6789",
    placedAt: "2026-06-18T11:00:00Z",
    totalPrice: "1920.00",
    subtotalPrice: "1800.00",
    totalDiscounts: "0.00",
    totalShipping: "120.00",
    currency: "EGP",
    status: "open",
    financialStatus: "pending",
    fulfillmentStatus: "unfulfilled",
    shipmentStatus: "pending",
    codAmount: "1920.00",
    lineItems: [
      { id: "li_003a", title: "Denim Jacket", sku: "DJ-IND-L", quantity: 1, unitPrice: "950.00", totalPrice: "950.00" },
      { id: "li_003b", title: "Canvas Sneakers", sku: "CS-WHT-43", quantity: 1, unitPrice: "600.00", totalPrice: "600.00" },
      { id: "li_003c", title: "Classic Cotton T-Shirt", sku: "CCT-BLK-L", quantity: 1, unitPrice: "250.00", totalPrice: "250.00" },
    ],
  },
  {
    id: "ord_004",
    orderNumber: "1004",
    customerName: "Nour El-Din",
    customerEmail: "nour.eldin@gmail.com",
    customerPhone: "+20 100 456 7890",
    placedAt: "2026-06-17T16:45:00Z",
    totalPrice: "650.00",
    subtotalPrice: "550.00",
    totalDiscounts: "0.00",
    totalShipping: "100.00",
    currency: "EGP",
    status: "open",
    financialStatus: "paid",
    fulfillmentStatus: "fulfilled",
    shipmentStatus: "in_transit",
    trackingNumber: "EG20260617004",
    lineItems: [
      { id: "li_004a", title: "Floral Maxi Skirt", sku: "FMS-PNK-M", quantity: 1, unitPrice: "350.00", totalPrice: "350.00" },
      { id: "li_004b", title: "Silk Scarf", sku: "SS-BLU-OS", quantity: 1, unitPrice: "200.00", totalPrice: "200.00" },
    ],
  },
  {
    id: "ord_005",
    orderNumber: "1005",
    customerName: "Yasmine Khalil",
    customerEmail: "yasmine.k@gmail.com",
    customerPhone: "+20 112 567 8901",
    placedAt: "2026-06-16T08:20:00Z",
    totalPrice: "2100.00",
    subtotalPrice: "2000.00",
    totalDiscounts: "100.00",
    totalShipping: "200.00",
    currency: "EGP",
    status: "open",
    financialStatus: "paid",
    fulfillmentStatus: "fulfilled",
    shipmentStatus: "delivered",
    trackingNumber: "EG20260616005",
    deliveryDate: "2026-06-18",
    lineItems: [
      { id: "li_005a", title: "Leather Crossbody Bag", sku: "LCB-TAN-OS", quantity: 1, unitPrice: "850.00", totalPrice: "850.00" },
      { id: "li_005b", title: "Embroidered Kaftan", sku: "EK-WHT-L", quantity: 1, unitPrice: "750.00", totalPrice: "750.00" },
      { id: "li_005c", title: "Silk Scarf", sku: "SS-GLD-OS", quantity: 1, unitPrice: "400.00", totalPrice: "400.00" },
    ],
  },
  {
    id: "ord_006",
    orderNumber: "1006",
    customerName: "Omar Sayed",
    customerEmail: "omar.sayed@hotmail.com",
    customerPhone: "+20 101 678 9012",
    placedAt: "2026-06-15T13:10:00Z",
    totalPrice: "500.00",
    subtotalPrice: "450.00",
    totalDiscounts: "50.00",
    totalShipping: "100.00",
    currency: "EGP",
    status: "cancelled",
    financialStatus: "refunded",
    fulfillmentStatus: null,
    refund: { reason: "Customer changed their mind", amount: "500.00", date: "2026-06-16" },
    lineItems: [
      { id: "li_006a", title: "Classic Cotton T-Shirt", sku: "CCT-NVY-XL", quantity: 2, unitPrice: "250.00", totalPrice: "500.00" },
    ],
  },
  {
    id: "ord_007",
    orderNumber: "1007",
    customerName: "Fatma Abdel-Aal",
    customerEmail: "fatma.aa@gmail.com",
    customerPhone: "+20 115 789 0123",
    placedAt: "2026-06-14T10:30:00Z",
    totalPrice: "1680.00",
    subtotalPrice: "1580.00",
    totalDiscounts: "0.00",
    totalShipping: "100.00",
    currency: "EGP",
    status: "open",
    financialStatus: "paid",
    fulfillmentStatus: "partially_fulfilled",
    shipmentStatus: "picked_up",
    trackingNumber: "EG20260614007",
    lineItems: [
      { id: "li_007a", title: "Summer Linen Dress", sku: "SLD-GRN-M", quantity: 1, unitPrice: "550.00", totalPrice: "550.00" },
      { id: "li_007b", title: "Leather Crossbody Bag", sku: "LCB-BLK-OS", quantity: 1, unitPrice: "850.00", totalPrice: "850.00" },
      { id: "li_007c", title: "Straw Beach Tote", sku: "SBT-NAT-OS", quantity: 1, unitPrice: "230.00", totalPrice: "230.00" },
    ],
  },
  {
    id: "ord_008",
    orderNumber: "1008",
    customerName: "Karim Mostafa",
    customerEmail: "karim.m@gmail.com",
    customerPhone: "+20 100 890 1234",
    placedAt: "2026-06-13T17:00:00Z",
    totalPrice: "350.00",
    subtotalPrice: "250.00",
    totalDiscounts: "0.00",
    totalShipping: "100.00",
    currency: "EGP",
    status: "open",
    financialStatus: "paid",
    fulfillmentStatus: "fulfilled",
    shipmentStatus: "delivered",
    trackingNumber: "EG20260613008",
    deliveryDate: "2026-06-15",
    lineItems: [
      { id: "li_008a", title: "Classic Cotton T-Shirt", sku: "CCT-GRY-S", quantity: 1, unitPrice: "250.00", totalPrice: "250.00" },
    ],
  },
  {
    id: "ord_009",
    orderNumber: "1009",
    customerName: "Hana Zaki",
    customerEmail: "hana.z@outlook.com",
    customerPhone: "+20 111 901 2345",
    placedAt: "2026-06-12T09:45:00Z",
    totalPrice: "1150.00",
    subtotalPrice: "1050.00",
    totalDiscounts: "0.00",
    totalShipping: "100.00",
    currency: "EGP",
    status: "closed",
    financialStatus: "paid",
    fulfillmentStatus: "fulfilled",
    shipmentStatus: "delivered",
    trackingNumber: "EG20260612009",
    deliveryDate: "2026-06-14",
    lineItems: [
      { id: "li_009a", title: "Floral Maxi Skirt", sku: "FMS-YEL-S", quantity: 1, unitPrice: "350.00", totalPrice: "350.00" },
      { id: "li_009b", title: "Embroidered Kaftan", sku: "EK-BLU-M", quantity: 1, unitPrice: "700.00", totalPrice: "700.00" },
    ],
  },
  {
    id: "ord_010",
    orderNumber: "1010",
    customerName: "Tamer Adel",
    customerEmail: "tamer.adel@yahoo.com",
    customerPhone: "+20 122 012 3456",
    placedAt: "2026-06-11T12:15:00Z",
    totalPrice: "900.00",
    subtotalPrice: "800.00",
    totalDiscounts: "0.00",
    totalShipping: "100.00",
    currency: "EGP",
    status: "open",
    financialStatus: "partially_refunded",
    fulfillmentStatus: "fulfilled",
    shipmentStatus: "delivered",
    trackingNumber: "EG20260611010",
    deliveryDate: "2026-06-13",
    refund: { reason: "Defective item returned", amount: "250.00", date: "2026-06-15" },
    lineItems: [
      { id: "li_010a", title: "Classic Cotton T-Shirt", sku: "CCT-WHT-L", quantity: 1, unitPrice: "250.00", totalPrice: "250.00" },
      { id: "li_010b", title: "Slim Fit Chinos", sku: "SFC-KHK-34", quantity: 1, unitPrice: "450.00", totalPrice: "450.00" },
      { id: "li_010c", title: "Straw Beach Tote", sku: "SBT-NAT-OS", quantity: 1, unitPrice: "100.00", totalPrice: "100.00" },
    ],
  },
  {
    id: "ord_011",
    orderNumber: "1011",
    customerName: "Layla Mahmoud",
    customerEmail: "layla.m@gmail.com",
    customerPhone: "+20 100 234 5678",
    placedAt: "2026-06-10T15:30:00Z",
    totalPrice: "1350.00",
    subtotalPrice: "1250.00",
    totalDiscounts: "0.00",
    totalShipping: "100.00",
    currency: "EGP",
    status: "closed",
    financialStatus: "paid",
    fulfillmentStatus: "fulfilled",
    shipmentStatus: "delivered",
    trackingNumber: "EG20260610011",
    deliveryDate: "2026-06-12",
    lineItems: [
      { id: "li_011a", title: "Denim Jacket", sku: "DJ-IND-M", quantity: 1, unitPrice: "950.00", totalPrice: "950.00" },
      { id: "li_011b", title: "Classic Cotton T-Shirt", sku: "CCT-BLK-M", quantity: 1, unitPrice: "250.00", totalPrice: "250.00" },
    ],
  },
  {
    id: "ord_012",
    orderNumber: "1012",
    customerName: "Adel Gamal",
    customerEmail: "adel.gamal@gmail.com",
    customerPhone: "+20 112 345 6789",
    placedAt: "2026-06-09T08:00:00Z",
    totalPrice: "600.00",
    subtotalPrice: "500.00",
    totalDiscounts: "0.00",
    totalShipping: "100.00",
    currency: "EGP",
    status: "open",
    financialStatus: "pending",
    fulfillmentStatus: "unfulfilled",
    shipmentStatus: "pending",
    codAmount: "600.00",
    lineItems: [
      { id: "li_012a", title: "Canvas Sneakers", sku: "CS-BLK-42", quantity: 1, unitPrice: "500.00", totalPrice: "500.00" },
    ],
  },
  {
    id: "ord_013",
    orderNumber: "1013",
    customerName: "Dina Roshdy",
    customerEmail: "dina.r@yahoo.com",
    customerPhone: "+20 101 456 7890",
    placedAt: "2026-06-08T11:20:00Z",
    totalPrice: "1550.00",
    subtotalPrice: "1400.00",
    totalDiscounts: "50.00",
    totalShipping: "200.00",
    currency: "EGP",
    status: "open",
    financialStatus: "paid",
    fulfillmentStatus: "fulfilled",
    shipmentStatus: "in_transit",
    trackingNumber: "EG20260608013",
    lineItems: [
      { id: "li_013a", title: "Leather Crossbody Bag", sku: "LCB-TAN-OS", quantity: 1, unitPrice: "850.00", totalPrice: "850.00" },
      { id: "li_013b", title: "Floral Maxi Skirt", sku: "FMS-PNK-L", quantity: 1, unitPrice: "350.00", totalPrice: "350.00" },
      { id: "li_013c", title: "Silk Scarf", sku: "SS-RED-OS", quantity: 1, unitPrice: "200.00", totalPrice: "200.00" },
    ],
  },
  {
    id: "ord_014",
    orderNumber: "1014",
    customerName: "Amr Shawky",
    customerEmail: "amr.shawky@hotmail.com",
    customerPhone: "+20 115 567 8901",
    placedAt: "2026-06-07T14:50:00Z",
    totalPrice: "450.00",
    subtotalPrice: "350.00",
    totalDiscounts: "0.00",
    totalShipping: "100.00",
    currency: "EGP",
    status: "cancelled",
    financialStatus: "refunded",
    fulfillmentStatus: null,
    refund: { reason: "Duplicate order", amount: "450.00", date: "2026-06-08" },
    lineItems: [
      { id: "li_014a", title: "Floral Maxi Skirt", sku: "FMS-YEL-M", quantity: 1, unitPrice: "350.00", totalPrice: "350.00" },
    ],
  },
  {
    id: "ord_015",
    orderNumber: "1015",
    customerName: "Mariam Fathi",
    customerEmail: "mariam.fathi@gmail.com",
    customerPhone: "+20 100 678 9012",
    placedAt: "2026-06-06T10:10:00Z",
    totalPrice: "2350.00",
    subtotalPrice: "2200.00",
    totalDiscounts: "150.00",
    totalShipping: "300.00",
    currency: "EGP",
    status: "closed",
    financialStatus: "paid",
    fulfillmentStatus: "fulfilled",
    shipmentStatus: "delivered",
    trackingNumber: "EG20260606015",
    deliveryDate: "2026-06-09",
    lineItems: [
      { id: "li_015a", title: "Denim Jacket", sku: "DJ-IND-S", quantity: 1, unitPrice: "950.00", totalPrice: "950.00" },
      { id: "li_015b", title: "Summer Linen Dress", sku: "SLD-WHT-M", quantity: 1, unitPrice: "550.00", totalPrice: "550.00" },
      { id: "li_015c", title: "Embroidered Kaftan", sku: "EK-RED-L", quantity: 1, unitPrice: "700.00", totalPrice: "700.00" },
    ],
  },
  {
    id: "ord_016",
    orderNumber: "1016",
    customerName: "Hassan Ali",
    customerEmail: "hassan.ali@gmail.com",
    customerPhone: "+20 111 789 0123",
    placedAt: "2026-06-05T18:30:00Z",
    totalPrice: "750.00",
    subtotalPrice: "650.00",
    totalDiscounts: "0.00",
    totalShipping: "100.00",
    currency: "EGP",
    status: "open",
    financialStatus: "paid",
    fulfillmentStatus: "fulfilled",
    shipmentStatus: "returned",
    trackingNumber: "EG20260605016",
    refund: { reason: "Wrong size delivered", amount: "750.00", date: "2026-06-12" },
    lineItems: [
      { id: "li_016a", title: "Slim Fit Chinos", sku: "SFC-NVY-30", quantity: 1, unitPrice: "450.00", totalPrice: "450.00" },
      { id: "li_016b", title: "Classic Cotton T-Shirt", sku: "CCT-WHT-S", quantity: 1, unitPrice: "250.00", totalPrice: "250.00" },
    ],
  },
  {
    id: "ord_017",
    orderNumber: "1017",
    customerName: "Reem Nabil",
    customerEmail: "reem.n@outlook.com",
    customerPhone: "+20 122 890 1234",
    placedAt: "2026-06-04T07:00:00Z",
    totalPrice: "480.00",
    subtotalPrice: "380.00",
    totalDiscounts: "0.00",
    totalShipping: "100.00",
    currency: "EGP",
    status: "closed",
    financialStatus: "paid",
    fulfillmentStatus: "fulfilled",
    shipmentStatus: "delivered",
    trackingNumber: "EG20260604017",
    deliveryDate: "2026-06-07",
    lineItems: [
      { id: "li_017a", title: "Straw Beach Tote", sku: "SBT-NAT-OS", quantity: 1, unitPrice: "230.00", totalPrice: "230.00" },
      { id: "li_017b", title: "Silk Scarf", sku: "SS-BLU-OS", quantity: 1, unitPrice: "200.00", totalPrice: "200.00" },
    ],
  },
  {
    id: "ord_018",
    orderNumber: "1018",
    customerName: "Khaled Youssef",
    customerEmail: "khaled.y@gmail.com",
    customerPhone: "+20 100 901 2345",
    placedAt: "2026-06-03T13:45:00Z",
    totalPrice: "1200.00",
    subtotalPrice: "1100.00",
    totalDiscounts: "0.00",
    totalShipping: "100.00",
    currency: "EGP",
    status: "open",
    financialStatus: "paid",
    fulfillmentStatus: "fulfilled",
    shipmentStatus: "picked_up",
    trackingNumber: "EG20260603018",
    lineItems: [
      { id: "li_018a", title: "Canvas Sneakers", sku: "CS-WHT-44", quantity: 1, unitPrice: "600.00", totalPrice: "600.00" },
      { id: "li_018b", title: "Classic Cotton T-Shirt", sku: "CCT-GRY-M", quantity: 2, unitPrice: "250.00", totalPrice: "500.00" },
    ],
  },
];

// ===========================================================================
// Inventory / Products mock data
// ===========================================================================

export interface MockVariant {
  id: string;
  title: string;
  sku: string;
  price: string;
  compareAtPrice: string | null;
  inventoryQuantity: number;
  costInputs?: { unitCost: string; shippingCost: string; packagingCost: string; effectiveDate: string }[];
}

export interface MockProduct {
  id: string;
  title: string;
  status: string;
  vendor: string;
  productType: string;
  variants: MockVariant[];
  imageUrl?: string;
}

export const mockProducts: MockProduct[] = [
  {
    id: "prod_01",
    title: "Classic Cotton T-Shirt",
    status: "active",
    vendor: "Cairo Textiles",
    productType: "Tops",
    variants: [
      { id: "v_01a", title: "White / M", sku: "CCT-WHT-M", price: "250.00", compareAtPrice: "300.00", inventoryQuantity: 45, costInputs: [{ unitCost: "50.00", shippingCost: "10.00", packagingCost: "5.00", effectiveDate: "2026-01-15" }] },
      { id: "v_01b", title: "Black / L", sku: "CCT-BLK-L", price: "250.00", compareAtPrice: "300.00", inventoryQuantity: 32, costInputs: [{ unitCost: "50.00", shippingCost: "10.00", packagingCost: "5.00", effectiveDate: "2026-01-15" }] },
      { id: "v_01c", title: "Grey / S", sku: "CCT-GRY-S", price: "250.00", compareAtPrice: null, inventoryQuantity: 8, costInputs: [{ unitCost: "52.00", shippingCost: "10.00", packagingCost: "5.00", effectiveDate: "2026-03-01" }] },
    ],
  },
  {
    id: "prod_02",
    title: "Summer Linen Dress",
    status: "active",
    vendor: "Delta Fashion House",
    productType: "Dresses",
    variants: [
      { id: "v_02a", title: "Blue / S", sku: "SLD-BLU-S", price: "550.00", compareAtPrice: "650.00", inventoryQuantity: 18, costInputs: [{ unitCost: "120.00", shippingCost: "15.00", packagingCost: "8.00", effectiveDate: "2026-02-01" }] },
      { id: "v_02b", title: "Green / M", sku: "SLD-GRN-M", price: "550.00", compareAtPrice: null, inventoryQuantity: 12, costInputs: [{ unitCost: "120.00", shippingCost: "15.00", packagingCost: "8.00", effectiveDate: "2026-02-01" }] },
      { id: "v_02c", title: "White / M", sku: "SLD-WHT-M", price: "550.00", compareAtPrice: "650.00", inventoryQuantity: 5, costInputs: [{ unitCost: "125.00", shippingCost: "15.00", packagingCost: "8.00", effectiveDate: "2026-04-10" }] },
    ],
  },
  {
    id: "prod_03",
    title: "Leather Crossbody Bag",
    status: "active",
    vendor: "Nile Leather Co.",
    productType: "Bags",
    variants: [
      { id: "v_03a", title: "Tan / One Size", sku: "LCB-TAN-OS", price: "850.00", compareAtPrice: "999.00", inventoryQuantity: 14, costInputs: [{ unitCost: "280.00", shippingCost: "20.00", packagingCost: "15.00", effectiveDate: "2026-01-20" }] },
      { id: "v_03b", title: "Black / One Size", sku: "LCB-BLK-OS", price: "850.00", compareAtPrice: null, inventoryQuantity: 9, costInputs: [{ unitCost: "280.00", shippingCost: "20.00", packagingCost: "15.00", effectiveDate: "2026-01-20" }] },
    ],
  },
  {
    id: "prod_04",
    title: "Slim Fit Chinos",
    status: "active",
    vendor: "Cairo Textiles",
    productType: "Bottoms",
    variants: [
      { id: "v_04a", title: "Black / 32", sku: "SFC-BLK-32", price: "450.00", compareAtPrice: "520.00", inventoryQuantity: 22, costInputs: [{ unitCost: "90.00", shippingCost: "12.00", packagingCost: "6.00", effectiveDate: "2026-01-15" }] },
      { id: "v_04b", title: "Khaki / 34", sku: "SFC-KHK-34", price: "450.00", compareAtPrice: null, inventoryQuantity: 15, costInputs: [{ unitCost: "90.00", shippingCost: "12.00", packagingCost: "6.00", effectiveDate: "2026-01-15" }] },
      { id: "v_04c", title: "Navy / 30", sku: "SFC-NVY-30", price: "450.00", compareAtPrice: "520.00", inventoryQuantity: 0, costInputs: [{ unitCost: "95.00", shippingCost: "12.00", packagingCost: "6.00", effectiveDate: "2026-03-15" }] },
    ],
  },
  {
    id: "prod_05",
    title: "Floral Maxi Skirt",
    status: "active",
    vendor: "Delta Fashion House",
    productType: "Bottoms",
    variants: [
      { id: "v_05a", title: "Pink / M", sku: "FMS-PNK-M", price: "350.00", compareAtPrice: null, inventoryQuantity: 20, costInputs: [{ unitCost: "70.00", shippingCost: "10.00", packagingCost: "5.00", effectiveDate: "2026-02-10" }] },
      { id: "v_05b", title: "Yellow / S", sku: "FMS-YEL-S", price: "350.00", compareAtPrice: "400.00", inventoryQuantity: 3, costInputs: [{ unitCost: "70.00", shippingCost: "10.00", packagingCost: "5.00", effectiveDate: "2026-02-10" }] },
    ],
  },
  {
    id: "prod_06",
    title: "Canvas Sneakers",
    status: "active",
    vendor: "Sphinx Footwear",
    productType: "Shoes",
    variants: [
      { id: "v_06a", title: "White / 43", sku: "CS-WHT-43", price: "600.00", compareAtPrice: "700.00", inventoryQuantity: 11, costInputs: [{ unitCost: "180.00", shippingCost: "20.00", packagingCost: "10.00", effectiveDate: "2026-01-10" }] },
      { id: "v_06b", title: "Black / 42", sku: "CS-BLK-42", price: "500.00", compareAtPrice: null, inventoryQuantity: 7, costInputs: [{ unitCost: "150.00", shippingCost: "20.00", packagingCost: "10.00", effectiveDate: "2026-01-10" }] },
      { id: "v_06c", title: "White / 44", sku: "CS-WHT-44", price: "600.00", compareAtPrice: "700.00", inventoryQuantity: 0, costInputs: [{ unitCost: "185.00", shippingCost: "20.00", packagingCost: "10.00", effectiveDate: "2026-04-01" }] },
    ],
  },
  {
    id: "prod_07",
    title: "Silk Scarf",
    status: "active",
    vendor: "Alexandria Silks",
    productType: "Accessories",
    variants: [
      { id: "v_07a", title: "Red / One Size", sku: "SS-RED-OS", price: "400.00", compareAtPrice: null, inventoryQuantity: 30, costInputs: [{ unitCost: "60.00", shippingCost: "5.00", packagingCost: "5.00", effectiveDate: "2026-01-05" }] },
      { id: "v_07b", title: "Blue / One Size", sku: "SS-BLU-OS", price: "200.00", compareAtPrice: "250.00", inventoryQuantity: 25, costInputs: [{ unitCost: "40.00", shippingCost: "5.00", packagingCost: "5.00", effectiveDate: "2026-01-05" }] },
      { id: "v_07c", title: "Gold / One Size", sku: "SS-GLD-OS", price: "400.00", compareAtPrice: null, inventoryQuantity: 18, costInputs: [{ unitCost: "65.00", shippingCost: "5.00", packagingCost: "5.00", effectiveDate: "2026-03-20" }] },
    ],
  },
  {
    id: "prod_08",
    title: "Denim Jacket",
    status: "active",
    vendor: "Cairo Textiles",
    productType: "Outerwear",
    variants: [
      { id: "v_08a", title: "Indigo / L", sku: "DJ-IND-L", price: "950.00", compareAtPrice: "1100.00", inventoryQuantity: 6, costInputs: [{ unitCost: "300.00", shippingCost: "25.00", packagingCost: "10.00", effectiveDate: "2026-01-15" }] },
      { id: "v_08b", title: "Indigo / M", sku: "DJ-IND-M", price: "950.00", compareAtPrice: null, inventoryQuantity: 4, costInputs: [{ unitCost: "300.00", shippingCost: "25.00", packagingCost: "10.00", effectiveDate: "2026-01-15" }] },
      { id: "v_08c", title: "Indigo / S", sku: "DJ-IND-S", price: "950.00", compareAtPrice: "1100.00", inventoryQuantity: 2, costInputs: [{ unitCost: "310.00", shippingCost: "25.00", packagingCost: "10.00", effectiveDate: "2026-05-01" }] },
    ],
  },
  {
    id: "prod_09",
    title: "Embroidered Kaftan",
    status: "draft",
    vendor: "Delta Fashion House",
    productType: "Dresses",
    variants: [
      { id: "v_09a", title: "White / L", sku: "EK-WHT-L", price: "750.00", compareAtPrice: "900.00", inventoryQuantity: 10, costInputs: [{ unitCost: "200.00", shippingCost: "15.00", packagingCost: "10.00", effectiveDate: "2026-02-20" }] },
      { id: "v_09b", title: "Blue / M", sku: "EK-BLU-M", price: "700.00", compareAtPrice: null, inventoryQuantity: 8, costInputs: [{ unitCost: "190.00", shippingCost: "15.00", packagingCost: "10.00", effectiveDate: "2026-02-20" }] },
      { id: "v_09c", title: "Red / L", sku: "EK-RED-L", price: "700.00", compareAtPrice: null, inventoryQuantity: 12, costInputs: [{ unitCost: "195.00", shippingCost: "15.00", packagingCost: "10.00", effectiveDate: "2026-02-20" }] },
    ],
  },
  {
    id: "prod_10",
    title: "Straw Beach Tote",
    status: "active",
    vendor: "Fayoum Crafts",
    productType: "Bags",
    variants: [
      { id: "v_10a", title: "Natural / One Size", sku: "SBT-NAT-OS", price: "230.00", compareAtPrice: "280.00", inventoryQuantity: 35, costInputs: [{ unitCost: "45.00", shippingCost: "8.00", packagingCost: "5.00", effectiveDate: "2026-01-25" }] },
    ],
  },
  {
    id: "prod_11",
    title: "Linen Button-Down Shirt",
    status: "archived",
    vendor: "Cairo Textiles",
    productType: "Tops",
    variants: [
      { id: "v_11a", title: "White / M", sku: "LBS-WHT-M", price: "380.00", compareAtPrice: null, inventoryQuantity: 0, costInputs: [{ unitCost: "80.00", shippingCost: "10.00", packagingCost: "5.00", effectiveDate: "2025-06-01" }] },
      { id: "v_11b", title: "Blue / L", sku: "LBS-BLU-L", price: "380.00", compareAtPrice: null, inventoryQuantity: 0, costInputs: [{ unitCost: "80.00", shippingCost: "10.00", packagingCost: "5.00", effectiveDate: "2025-06-01" }] },
    ],
  },
  {
    id: "prod_12",
    title: "Woven Leather Belt",
    status: "draft",
    vendor: "Nile Leather Co.",
    productType: "Accessories",
    variants: [
      { id: "v_12a", title: "Brown / S", sku: "WLB-BRN-S", price: "320.00", compareAtPrice: "380.00", inventoryQuantity: 20, costInputs: [{ unitCost: "75.00", shippingCost: "8.00", packagingCost: "4.00", effectiveDate: "2026-05-10" }] },
      { id: "v_12b", title: "Black / M", sku: "WLB-BLK-M", price: "320.00", compareAtPrice: null, inventoryQuantity: 15, costInputs: [{ unitCost: "75.00", shippingCost: "8.00", packagingCost: "4.00", effectiveDate: "2026-05-10" }] },
    ],
  },
];

// ===========================================================================
// Shipments mock data
// ===========================================================================

export interface MockShipment {
  id: string;
  orderId: string;
  orderNumber: string;
  trackingNumber: string;
  status: "pending" | "picked_up" | "in_transit" | "delivered" | "returned";
  codAmount: string;
  codCollected: string;
  shippedAt: string | null;
  deliveredAt: string | null;
  createdAt: string;
}

export const mockShipments: MockShipment[] = [
  { id: "shp_001", orderId: "ord_001", orderNumber: "1001", trackingNumber: "BOSTA-20260618-001", status: "delivered", codAmount: "0.00", codCollected: "0.00", shippedAt: "2026-06-18T08:00:00Z", deliveredAt: "2026-06-19T14:30:00Z", createdAt: "2026-06-17T16:00:00Z" },
  { id: "shp_002", orderId: "ord_002", orderNumber: "1002", trackingNumber: "BOSTA-20260619-002", status: "pending", codAmount: "780.00", codCollected: "0.00", shippedAt: null, deliveredAt: null, createdAt: "2026-06-19T15:00:00Z" },
  { id: "shp_003", orderId: "ord_003", orderNumber: "1003", trackingNumber: "BOSTA-20260618-003", status: "pending", codAmount: "1920.00", codCollected: "0.00", shippedAt: null, deliveredAt: null, createdAt: "2026-06-18T12:00:00Z" },
  { id: "shp_004", orderId: "ord_004", orderNumber: "1004", trackingNumber: "BOSTA-20260617-004", status: "in_transit", codAmount: "650.00", codCollected: "0.00", shippedAt: "2026-06-17T10:00:00Z", deliveredAt: null, createdAt: "2026-06-17T09:00:00Z" },
  { id: "shp_005", orderId: "ord_005", orderNumber: "1005", trackingNumber: "BOSTA-20260616-005", status: "delivered", codAmount: "0.00", codCollected: "0.00", shippedAt: "2026-06-16T09:30:00Z", deliveredAt: "2026-06-18T11:00:00Z", createdAt: "2026-06-16T08:30:00Z" },
  { id: "shp_006", orderId: "ord_007", orderNumber: "1007", trackingNumber: "BOSTA-20260614-006", status: "picked_up", codAmount: "1680.00", codCollected: "0.00", shippedAt: "2026-06-14T14:00:00Z", deliveredAt: null, createdAt: "2026-06-14T11:00:00Z" },
  { id: "shp_007", orderId: "ord_008", orderNumber: "1008", trackingNumber: "BOSTA-20260613-007", status: "delivered", codAmount: "350.00", codCollected: "350.00", shippedAt: "2026-06-13T10:00:00Z", deliveredAt: "2026-06-15T13:00:00Z", createdAt: "2026-06-13T09:00:00Z" },
  { id: "shp_008", orderId: "ord_009", orderNumber: "1009", trackingNumber: "BOSTA-20260612-008", status: "delivered", codAmount: "1150.00", codCollected: "1150.00", shippedAt: "2026-06-12T11:00:00Z", deliveredAt: "2026-06-14T16:00:00Z", createdAt: "2026-06-12T10:00:00Z" },
  { id: "shp_009", orderId: "ord_010", orderNumber: "1010", trackingNumber: "BOSTA-20260611-009", status: "delivered", codAmount: "900.00", codCollected: "650.00", shippedAt: "2026-06-11T08:30:00Z", deliveredAt: "2026-06-13T12:00:00Z", createdAt: "2026-06-11T08:00:00Z" },
  { id: "shp_010", orderId: "ord_011", orderNumber: "1011", trackingNumber: "BOSTA-20260610-010", status: "delivered", codAmount: "1350.00", codCollected: "1350.00", shippedAt: "2026-06-10T09:00:00Z", deliveredAt: "2026-06-12T15:00:00Z", createdAt: "2026-06-10T08:00:00Z" },
  { id: "shp_011", orderId: "ord_012", orderNumber: "1012", trackingNumber: "BOSTA-20260609-011", status: "pending", codAmount: "600.00", codCollected: "0.00", shippedAt: null, deliveredAt: null, createdAt: "2026-06-09T08:30:00Z" },
  { id: "shp_012", orderId: "ord_013", orderNumber: "1013", trackingNumber: "BOSTA-20260608-012", status: "in_transit", codAmount: "1550.00", codCollected: "0.00", shippedAt: "2026-06-08T14:00:00Z", deliveredAt: null, createdAt: "2026-06-08T12:00:00Z" },
  { id: "shp_013", orderId: "ord_015", orderNumber: "1015", trackingNumber: "BOSTA-20260606-013", status: "delivered", codAmount: "0.00", codCollected: "0.00", shippedAt: "2026-06-06T11:00:00Z", deliveredAt: "2026-06-09T10:00:00Z", createdAt: "2026-06-06T10:00:00Z" },
  { id: "shp_014", orderId: "ord_016", orderNumber: "1016", trackingNumber: "BOSTA-20260605-014", status: "returned", codAmount: "750.00", codCollected: "0.00", shippedAt: "2026-06-05T10:00:00Z", deliveredAt: null, createdAt: "2026-06-05T09:00:00Z" },
  { id: "shp_015", orderId: "ord_017", orderNumber: "1017", trackingNumber: "BOSTA-20260604-015", status: "delivered", codAmount: "480.00", codCollected: "480.00", shippedAt: "2026-06-04T08:00:00Z", deliveredAt: "2026-06-07T11:30:00Z", createdAt: "2026-06-04T07:30:00Z" },
  { id: "shp_016", orderId: "ord_018", orderNumber: "1018", trackingNumber: "BOSTA-20260603-016", status: "picked_up", codAmount: "1200.00", codCollected: "0.00", shippedAt: "2026-06-03T15:00:00Z", deliveredAt: null, createdAt: "2026-06-03T14:00:00Z" },
  { id: "shp_017", orderId: "ord_002", orderNumber: "1002", trackingNumber: "BOSTA-20260620-017", status: "pending", codAmount: "0.00", codCollected: "0.00", shippedAt: null, deliveredAt: null, createdAt: "2026-06-20T10:00:00Z" },
  { id: "shp_018", orderId: "ord_003", orderNumber: "1003", trackingNumber: "BOSTA-20260620-018", status: "in_transit", codAmount: "1920.00", codCollected: "960.00", shippedAt: "2026-06-19T08:00:00Z", deliveredAt: null, createdAt: "2026-06-18T16:00:00Z" },
];

// ===========================================================================
// Expenses mock data
// ===========================================================================

export interface MockExpense {
  id: string;
  category: "photo_shoot" | "content_creation" | "pr_influencer" | "subscription" | "packaging_bulk" | "other";
  description: string;
  amount: string;
  date: string;
  isRecurring: boolean;
  recurringInterval: string | null;
}

export const mockExpenses: MockExpense[] = [
  { id: "exp_001", category: "photo_shoot", description: "June Product Photoshoot - Summer Collection", amount: "3500.00", date: "2026-06-02", isRecurring: false, recurringInterval: null },
  { id: "exp_002", category: "subscription", description: "Shopify Monthly Plan", amount: "1200.00", date: "2026-06-01", isRecurring: true, recurringInterval: "monthly" },
  { id: "exp_003", category: "content_creation", description: "Instagram Reel Production (3 reels)", amount: "2000.00", date: "2026-06-05", isRecurring: false, recurringInterval: null },
  { id: "exp_004", category: "pr_influencer", description: "Micro-Influencer Collaboration - @fashionista_cairo", amount: "1500.00", date: "2026-06-08", isRecurring: false, recurringInterval: null },
  { id: "exp_005", category: "subscription", description: "Canva Pro Annual (monthly share)", amount: "150.00", date: "2026-06-01", isRecurring: true, recurringInterval: "monthly" },
  { id: "exp_006", category: "packaging_bulk", description: "Branded Tissue Paper & Stickers (5000 pcs)", amount: "1800.00", date: "2026-06-10", isRecurring: false, recurringInterval: null },
  { id: "exp_007", category: "subscription", description: "Bosta Shipping Integration Fee", amount: "250.00", date: "2026-06-01", isRecurring: true, recurringInterval: "monthly" },
  { id: "exp_008", category: "other", description: "Return Shipping Costs (June batch)", amount: "450.00", date: "2026-06-15", isRecurring: false, recurringInterval: null },
  { id: "exp_009", category: "content_creation", description: "Product Copywriting - New Arrivals", amount: "800.00", date: "2026-06-12", isRecurring: false, recurringInterval: null },
  { id: "exp_010", category: "photo_shoot", description: "Lifestyle Shoot - Outdoor Location", amount: "2500.00", date: "2026-06-18", isRecurring: false, recurringInterval: null },
  { id: "exp_011", category: "subscription", description: "Google Workspace Business", amount: "450.00", date: "2026-06-01", isRecurring: true, recurringInterval: "monthly" },
  { id: "exp_012", category: "packaging_bulk", description: "Custom Mailer Boxes (1000 pcs)", amount: "3200.00", date: "2026-05-28", isRecurring: false, recurringInterval: null },
];

// ===========================================================================
// Employees / Salaries mock data
// ===========================================================================

export interface MockEmployee {
  id: string;
  name: string;
  title: string;
  baseSalary: string;
  payDay: number;
  allowances: string;
  commissionType: string | null;
  commissionValue: string | null;
  isActive: boolean;
}

export const mockEmployees: MockEmployee[] = [
  { id: "emp_001", name: "Mohamed Ali", title: "Warehouse Manager", baseSalary: "8000.00", payDay: 25, allowances: "1500.00", commissionType: null, commissionValue: null, isActive: true },
  { id: "emp_002", name: "Nour Hassan", title: "Social Media Manager", baseSalary: "6000.00", payDay: 25, allowances: "500.00", commissionType: "percentage", commissionValue: "2", isActive: true },
  { id: "emp_003", name: "Youssef Karim", title: "Customer Service Lead", baseSalary: "5500.00", payDay: 25, allowances: "500.00", commissionType: "fixed", commissionValue: "15", isActive: true },
  { id: "emp_004", name: "Salma Tarek", title: "Content Creator", baseSalary: "5000.00", payDay: 25, allowances: "500.00", commissionType: null, commissionValue: null, isActive: true },
  { id: "emp_005", name: "Amir Fawzy", title: "Part-time Packer", baseSalary: "3000.00", payDay: 25, allowances: "0.00", commissionType: null, commissionValue: null, isActive: false },
];

// ===========================================================================
// Net Profit trend (daily for 7 days)
// ===========================================================================

export const netProfitTrendData = days7.map((d, i) => ({
  date: d.label,
  profit: [850, -200, 1200, 580, -350, 900, -430][i],
}));
