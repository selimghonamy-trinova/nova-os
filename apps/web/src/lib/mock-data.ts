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
  variantTitle: string;
  sku: string;
  quantity: number;
  unitPrice: string;
  totalPrice: string;
  unitCogs: string;
  attributedAdCost: string;
  grossMargin: string;
  netContribution: string;
}

export interface MockActivityEvent {
  id: string;
  timestamp: string;
  source: "shopify" | "bosta" | "nova_os";
  description: string;
}

export interface MockOrder {
  id: string;
  novaOsNumber: number;
  orderNumber: string;
  shopifyOrderId: string;
  bostaTrackingNumber: string | null;
  bostaDeliveryId: string | null;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  customerAddress: string;
  customerCity: string;
  customerZone: string;
  placedAt: string;
  totalPrice: string;
  subtotalPrice: string;
  totalDiscounts: string;
  totalShipping: string;
  currency: string;
  status: string;
  financialStatus: string;
  fulfillmentStatus: string | null;
  shipmentStatus: string | null;
  codAmount: string;
  codCollected: string;
  shippingZone: string | null;
  shippingRate: string | null;
  deliveryAttempts: number;
  receiverName: string | null;
  receiverPhone: string | null;
  deliveryAddress: string | null;
  shippedAt: string | null;
  deliveredAt: string | null;
  pickupDate: string | null;
  awbPdfUrl: string | null;
  refundReason: string | null;
  refundAmount: string | null;
  refundedAt: string | null;
  lineItems: MockLineItem[];
  activityLog: MockActivityEvent[];
}

export const mockOrders: MockOrder[] = [
  {
    id: "ord_001",
    novaOsNumber: 1,
    orderNumber: "1001",
    shopifyOrderId: "5678901001",
    bostaTrackingNumber: "BOS-100200301",
    bostaDeliveryId: "DEL-A00001",
    customerName: "Ahmed Hassan",
    customerEmail: "ahmed.hassan@gmail.com",
    customerPhone: "+20 100 123 4567",
    customerAddress: "15 El-Tahrir St, Apt 4B",
    customerCity: "Cairo",
    customerZone: "Downtown",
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
    codAmount: "0.00",
    codCollected: "0.00",
    shippingZone: "Cairo Central",
    shippingRate: "35.00",
    deliveryAttempts: 1,
    receiverName: "Ahmed Hassan",
    receiverPhone: "+20 100 123 4567",
    deliveryAddress: "15 El-Tahrir St, Apt 4B, Downtown, Cairo",
    shippedAt: "2026-06-20T14:00:00Z",
    deliveredAt: "2026-06-21T11:30:00Z",
    pickupDate: "2026-06-20T12:00:00Z",
    awbPdfUrl: "/awb/BOS-100200301.pdf",
    refundReason: null,
    refundAmount: null,
    refundedAt: null,
    lineItems: [
      { id: "li_001a", title: "Classic Cotton T-Shirt", variantTitle: "White / M", sku: "CCT-WHT-M", quantity: 2, unitPrice: "250.00", totalPrice: "500.00", unitCogs: "50.00", attributedAdCost: "12.00", grossMargin: "68.0", netContribution: "376.00" },
      { id: "li_001b", title: "Slim Fit Chinos", variantTitle: "Black / 32", sku: "SFC-BLK-32", quantity: 1, unitPrice: "450.00", totalPrice: "450.00", unitCogs: "90.00", attributedAdCost: "18.00", grossMargin: "76.0", netContribution: "342.00" },
      { id: "li_001c", title: "Silk Scarf", variantTitle: "Red / One Size", sku: "SS-RED-OS", quantity: 1, unitPrice: "400.00", totalPrice: "400.00", unitCogs: "60.00", attributedAdCost: "15.00", grossMargin: "81.3", netContribution: "325.00" },
    ],
    activityLog: [
      { id: "act_001a", timestamp: "2026-06-20T09:15:00Z", source: "shopify", description: "Order #1001 created" },
      { id: "act_001b", timestamp: "2026-06-20T09:15:05Z", source: "nova_os", description: "Synced as NOS-0001" },
      { id: "act_001c", timestamp: "2026-06-20T12:00:00Z", source: "bosta", description: "Shipment BOS-100200301 picked up" },
      { id: "act_001d", timestamp: "2026-06-20T14:00:00Z", source: "bosta", description: "In transit to Cairo Central" },
      { id: "act_001e", timestamp: "2026-06-21T11:30:00Z", source: "bosta", description: "Delivered to Ahmed Hassan" },
      { id: "act_001f", timestamp: "2026-06-21T11:30:00Z", source: "shopify", description: "Order marked as fulfilled" },
    ],
  },
  {
    id: "ord_002",
    novaOsNumber: 2,
    orderNumber: "1002",
    shopifyOrderId: "5678901002",
    bostaTrackingNumber: "BOS-100200302",
    bostaDeliveryId: "DEL-A00002",
    customerName: "Sara Ibrahim",
    customerEmail: "sara.ibrahim@outlook.com",
    customerPhone: "+20 111 234 5678",
    customerAddress: "28 Corniche El-Nil, Floor 3",
    customerCity: "Alexandria",
    customerZone: "Miami",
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
    codAmount: "780.00",
    codCollected: "0.00",
    shippingZone: "Alexandria",
    shippingRate: "45.00",
    deliveryAttempts: 0,
    receiverName: null,
    receiverPhone: null,
    deliveryAddress: "28 Corniche El-Nil, Floor 3, Miami, Alexandria",
    shippedAt: null,
    deliveredAt: null,
    pickupDate: null,
    awbPdfUrl: "/awb/BOS-100200302.pdf",
    refundReason: null,
    refundAmount: null,
    refundedAt: null,
    lineItems: [
      { id: "li_002a", title: "Summer Linen Dress", variantTitle: "Blue / S", sku: "SLD-BLU-S", quantity: 1, unitPrice: "550.00", totalPrice: "550.00", unitCogs: "120.00", attributedAdCost: "22.00", grossMargin: "74.2", netContribution: "408.00" },
      { id: "li_002b", title: "Straw Beach Tote", variantTitle: "Natural / One Size", sku: "SBT-NAT-OS", quantity: 1, unitPrice: "230.00", totalPrice: "230.00", unitCogs: "45.00", attributedAdCost: "8.00", grossMargin: "77.0", netContribution: "177.00" },
    ],
    activityLog: [
      { id: "act_002a", timestamp: "2026-06-19T14:30:00Z", source: "shopify", description: "Order #1002 created" },
      { id: "act_002b", timestamp: "2026-06-19T14:30:04Z", source: "nova_os", description: "Synced as NOS-0002" },
      { id: "act_002c", timestamp: "2026-06-19T15:00:00Z", source: "bosta", description: "Shipment BOS-100200302 created, awaiting pickup" },
      { id: "act_002d", timestamp: "2026-06-20T10:00:00Z", source: "nova_os", description: "COD amount set: EGP 780.00" },
    ],
  },
  {
    id: "ord_003",
    novaOsNumber: 3,
    orderNumber: "1003",
    shopifyOrderId: "5678901003",
    bostaTrackingNumber: "BOS-100200303",
    bostaDeliveryId: "DEL-A00003",
    customerName: "Mohamed Farid",
    customerEmail: "m.farid@yahoo.com",
    customerPhone: "+20 122 345 6789",
    customerAddress: "7 Gameat El-Dowal St",
    customerCity: "Giza",
    customerZone: "Mohandessin",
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
    codCollected: "0.00",
    shippingZone: "Giza",
    shippingRate: "40.00",
    deliveryAttempts: 0,
    receiverName: null,
    receiverPhone: null,
    deliveryAddress: "7 Gameat El-Dowal St, Mohandessin, Giza",
    shippedAt: null,
    deliveredAt: null,
    pickupDate: null,
    awbPdfUrl: "/awb/BOS-100200303.pdf",
    refundReason: null,
    refundAmount: null,
    refundedAt: null,
    lineItems: [
      { id: "li_003a", title: "Denim Jacket", variantTitle: "Indigo / L", sku: "DJ-IND-L", quantity: 1, unitPrice: "950.00", totalPrice: "950.00", unitCogs: "300.00", attributedAdCost: "25.00", grossMargin: "65.8", netContribution: "625.00" },
      { id: "li_003b", title: "Canvas Sneakers", variantTitle: "White / 43", sku: "CS-WHT-43", quantity: 1, unitPrice: "600.00", totalPrice: "600.00", unitCogs: "180.00", attributedAdCost: "20.00", grossMargin: "66.7", netContribution: "400.00" },
      { id: "li_003c", title: "Classic Cotton T-Shirt", variantTitle: "Black / L", sku: "CCT-BLK-L", quantity: 1, unitPrice: "250.00", totalPrice: "250.00", unitCogs: "50.00", attributedAdCost: "10.00", grossMargin: "76.0", netContribution: "190.00" },
    ],
    activityLog: [
      { id: "act_003a", timestamp: "2026-06-18T11:00:00Z", source: "shopify", description: "Order #1003 created (COD)" },
      { id: "act_003b", timestamp: "2026-06-18T11:00:06Z", source: "nova_os", description: "Synced as NOS-0003" },
      { id: "act_003c", timestamp: "2026-06-18T12:00:00Z", source: "bosta", description: "Shipment BOS-100200303 created, awaiting pickup" },
      { id: "act_003d", timestamp: "2026-06-18T16:00:00Z", source: "nova_os", description: "COD amount set: EGP 1,920.00" },
    ],
  },
  {
    id: "ord_004",
    novaOsNumber: 4,
    orderNumber: "1004",
    shopifyOrderId: "5678901004",
    bostaTrackingNumber: "BOS-100200304",
    bostaDeliveryId: "DEL-A00004",
    customerName: "Nour El-Din",
    customerEmail: "nour.eldin@gmail.com",
    customerPhone: "+20 100 456 7890",
    customerAddress: "42 El-Horreya Ave, Apt 12",
    customerCity: "Mansoura",
    customerZone: "El-Mashaya",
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
    codAmount: "650.00",
    codCollected: "0.00",
    shippingZone: "Delta",
    shippingRate: "50.00",
    deliveryAttempts: 1,
    receiverName: null,
    receiverPhone: null,
    deliveryAddress: "42 El-Horreya Ave, Apt 12, El-Mashaya, Mansoura",
    shippedAt: "2026-06-17T10:00:00Z",
    deliveredAt: null,
    pickupDate: "2026-06-17T09:00:00Z",
    awbPdfUrl: "/awb/BOS-100200304.pdf",
    refundReason: null,
    refundAmount: null,
    refundedAt: null,
    lineItems: [
      { id: "li_004a", title: "Floral Maxi Skirt", variantTitle: "Pink / M", sku: "FMS-PNK-M", quantity: 1, unitPrice: "350.00", totalPrice: "350.00", unitCogs: "70.00", attributedAdCost: "14.00", grossMargin: "76.0", netContribution: "266.00" },
      { id: "li_004b", title: "Silk Scarf", variantTitle: "Blue / One Size", sku: "SS-BLU-OS", quantity: 1, unitPrice: "200.00", totalPrice: "200.00", unitCogs: "40.00", attributedAdCost: "8.00", grossMargin: "76.0", netContribution: "152.00" },
    ],
    activityLog: [
      { id: "act_004a", timestamp: "2026-06-17T16:45:00Z", source: "shopify", description: "Order #1004 created" },
      { id: "act_004b", timestamp: "2026-06-17T16:45:03Z", source: "nova_os", description: "Synced as NOS-0004" },
      { id: "act_004c", timestamp: "2026-06-17T09:00:00Z", source: "bosta", description: "Shipment BOS-100200304 picked up from warehouse" },
      { id: "act_004d", timestamp: "2026-06-17T10:00:00Z", source: "bosta", description: "In transit to Delta zone" },
      { id: "act_004e", timestamp: "2026-06-18T08:00:00Z", source: "bosta", description: "Delivery attempt 1 - customer not available" },
    ],
  },
  {
    id: "ord_005",
    novaOsNumber: 5,
    orderNumber: "1005",
    shopifyOrderId: "5678901005",
    bostaTrackingNumber: "BOS-100200305",
    bostaDeliveryId: "DEL-A00005",
    customerName: "Yasmine Khalil",
    customerEmail: "yasmine.k@gmail.com",
    customerPhone: "+20 112 567 8901",
    customerAddress: "9 Salah Salem St, Villa 3",
    customerCity: "Cairo",
    customerZone: "Nasr City",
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
    codAmount: "0.00",
    codCollected: "0.00",
    shippingZone: "Cairo East",
    shippingRate: "35.00",
    deliveryAttempts: 1,
    receiverName: "Yasmine Khalil",
    receiverPhone: "+20 112 567 8901",
    deliveryAddress: "9 Salah Salem St, Villa 3, Nasr City, Cairo",
    shippedAt: "2026-06-16T14:00:00Z",
    deliveredAt: "2026-06-18T10:45:00Z",
    pickupDate: "2026-06-16T12:30:00Z",
    awbPdfUrl: "/awb/BOS-100200305.pdf",
    refundReason: null,
    refundAmount: null,
    refundedAt: null,
    lineItems: [
      { id: "li_005a", title: "Leather Crossbody Bag", variantTitle: "Tan / One Size", sku: "LCB-TAN-OS", quantity: 1, unitPrice: "850.00", totalPrice: "850.00", unitCogs: "280.00", attributedAdCost: "20.00", grossMargin: "64.7", netContribution: "550.00" },
      { id: "li_005b", title: "Embroidered Kaftan", variantTitle: "White / L", sku: "EK-WHT-L", quantity: 1, unitPrice: "750.00", totalPrice: "750.00", unitCogs: "200.00", attributedAdCost: "18.00", grossMargin: "70.9", netContribution: "532.00" },
      { id: "li_005c", title: "Silk Scarf", variantTitle: "Gold / One Size", sku: "SS-GLD-OS", quantity: 1, unitPrice: "400.00", totalPrice: "400.00", unitCogs: "65.00", attributedAdCost: "12.00", grossMargin: "80.8", netContribution: "323.00" },
    ],
    activityLog: [
      { id: "act_005a", timestamp: "2026-06-16T08:20:00Z", source: "shopify", description: "Order #1005 created" },
      { id: "act_005b", timestamp: "2026-06-16T08:20:05Z", source: "nova_os", description: "Synced as NOS-0005" },
      { id: "act_005c", timestamp: "2026-06-16T12:30:00Z", source: "bosta", description: "Shipment BOS-100200305 picked up" },
      { id: "act_005d", timestamp: "2026-06-16T14:00:00Z", source: "bosta", description: "In transit to Cairo East" },
      { id: "act_005e", timestamp: "2026-06-18T10:45:00Z", source: "bosta", description: "Delivered to Yasmine Khalil" },
      { id: "act_005f", timestamp: "2026-06-18T10:45:00Z", source: "shopify", description: "Order marked as fulfilled" },
    ],
  },
  {
    id: "ord_006",
    novaOsNumber: 6,
    orderNumber: "1006",
    shopifyOrderId: "5678901006",
    bostaTrackingNumber: null,
    bostaDeliveryId: null,
    customerName: "Omar Sayed",
    customerEmail: "omar.sayed@hotmail.com",
    customerPhone: "+20 101 678 9012",
    customerAddress: "33 Port Said St",
    customerCity: "Cairo",
    customerZone: "Heliopolis",
    placedAt: "2026-06-15T13:10:00Z",
    totalPrice: "500.00",
    subtotalPrice: "450.00",
    totalDiscounts: "50.00",
    totalShipping: "100.00",
    currency: "EGP",
    status: "cancelled",
    financialStatus: "refunded",
    fulfillmentStatus: null,
    shipmentStatus: null,
    codAmount: "0.00",
    codCollected: "0.00",
    shippingZone: null,
    shippingRate: null,
    deliveryAttempts: 0,
    receiverName: null,
    receiverPhone: null,
    deliveryAddress: null,
    shippedAt: null,
    deliveredAt: null,
    pickupDate: null,
    awbPdfUrl: null,
    refundReason: "Customer changed their mind",
    refundAmount: "500.00",
    refundedAt: "2026-06-16T09:00:00Z",
    lineItems: [
      { id: "li_006a", title: "Classic Cotton T-Shirt", variantTitle: "Navy / XL", sku: "CCT-NVY-XL", quantity: 2, unitPrice: "250.00", totalPrice: "500.00", unitCogs: "50.00", attributedAdCost: "10.00", grossMargin: "76.0", netContribution: "380.00" },
    ],
    activityLog: [
      { id: "act_006a", timestamp: "2026-06-15T13:10:00Z", source: "shopify", description: "Order #1006 created" },
      { id: "act_006b", timestamp: "2026-06-15T13:10:04Z", source: "nova_os", description: "Synced as NOS-0006" },
      { id: "act_006c", timestamp: "2026-06-16T09:00:00Z", source: "shopify", description: "Full refund issued: EGP 500.00" },
      { id: "act_006d", timestamp: "2026-06-16T09:00:05Z", source: "nova_os", description: "Order status updated to cancelled" },
    ],
  },
  {
    id: "ord_007",
    novaOsNumber: 7,
    orderNumber: "1007",
    shopifyOrderId: "5678901007",
    bostaTrackingNumber: "BOS-100200307",
    bostaDeliveryId: "DEL-A00007",
    customerName: "Fatma Abdel-Aal",
    customerEmail: "fatma.aa@gmail.com",
    customerPhone: "+20 115 789 0123",
    customerAddress: "18 El-Nasr Road, Block 5",
    customerCity: "Cairo",
    customerZone: "Maadi",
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
    codAmount: "1680.00",
    codCollected: "0.00",
    shippingZone: "Cairo South",
    shippingRate: "35.00",
    deliveryAttempts: 0,
    receiverName: null,
    receiverPhone: null,
    deliveryAddress: "18 El-Nasr Road, Block 5, Maadi, Cairo",
    shippedAt: "2026-06-14T14:00:00Z",
    deliveredAt: null,
    pickupDate: "2026-06-14T13:00:00Z",
    awbPdfUrl: "/awb/BOS-100200307.pdf",
    refundReason: null,
    refundAmount: null,
    refundedAt: null,
    lineItems: [
      { id: "li_007a", title: "Summer Linen Dress", variantTitle: "Green / M", sku: "SLD-GRN-M", quantity: 1, unitPrice: "550.00", totalPrice: "550.00", unitCogs: "120.00", attributedAdCost: "18.00", grossMargin: "74.9", netContribution: "412.00" },
      { id: "li_007b", title: "Leather Crossbody Bag", variantTitle: "Black / One Size", sku: "LCB-BLK-OS", quantity: 1, unitPrice: "850.00", totalPrice: "850.00", unitCogs: "280.00", attributedAdCost: "22.00", grossMargin: "64.5", netContribution: "548.00" },
      { id: "li_007c", title: "Straw Beach Tote", variantTitle: "Natural / One Size", sku: "SBT-NAT-OS", quantity: 1, unitPrice: "230.00", totalPrice: "230.00", unitCogs: "45.00", attributedAdCost: "8.00", grossMargin: "77.0", netContribution: "177.00" },
    ],
    activityLog: [
      { id: "act_007a", timestamp: "2026-06-14T10:30:00Z", source: "shopify", description: "Order #1007 created" },
      { id: "act_007b", timestamp: "2026-06-14T10:30:05Z", source: "nova_os", description: "Synced as NOS-0007" },
      { id: "act_007c", timestamp: "2026-06-14T11:00:00Z", source: "bosta", description: "Shipment BOS-100200307 created" },
      { id: "act_007d", timestamp: "2026-06-14T13:00:00Z", source: "bosta", description: "Picked up from warehouse" },
      { id: "act_007e", timestamp: "2026-06-14T14:00:00Z", source: "shopify", description: "Partial fulfillment: 2 of 3 items shipped" },
    ],
  },
  {
    id: "ord_008",
    novaOsNumber: 8,
    orderNumber: "1008",
    shopifyOrderId: "5678901008",
    bostaTrackingNumber: "BOS-100200308",
    bostaDeliveryId: "DEL-A00008",
    customerName: "Karim Mostafa",
    customerEmail: "karim.m@gmail.com",
    customerPhone: "+20 100 890 1234",
    customerAddress: "55 Abbas El-Akkad St",
    customerCity: "Cairo",
    customerZone: "Nasr City",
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
    codAmount: "350.00",
    codCollected: "350.00",
    shippingZone: "Cairo East",
    shippingRate: "35.00",
    deliveryAttempts: 1,
    receiverName: "Karim Mostafa",
    receiverPhone: "+20 100 890 1234",
    deliveryAddress: "55 Abbas El-Akkad St, Nasr City, Cairo",
    shippedAt: "2026-06-13T10:00:00Z",
    deliveredAt: "2026-06-15T13:00:00Z",
    pickupDate: "2026-06-13T09:00:00Z",
    awbPdfUrl: "/awb/BOS-100200308.pdf",
    refundReason: null,
    refundAmount: null,
    refundedAt: null,
    lineItems: [
      { id: "li_008a", title: "Classic Cotton T-Shirt", variantTitle: "Grey / S", sku: "CCT-GRY-S", quantity: 1, unitPrice: "250.00", totalPrice: "250.00", unitCogs: "52.00", attributedAdCost: "10.00", grossMargin: "75.2", netContribution: "188.00" },
    ],
    activityLog: [
      { id: "act_008a", timestamp: "2026-06-13T17:00:00Z", source: "shopify", description: "Order #1008 created" },
      { id: "act_008b", timestamp: "2026-06-13T17:00:04Z", source: "nova_os", description: "Synced as NOS-0008" },
      { id: "act_008c", timestamp: "2026-06-13T09:00:00Z", source: "bosta", description: "Shipment BOS-100200308 picked up" },
      { id: "act_008d", timestamp: "2026-06-13T10:00:00Z", source: "bosta", description: "In transit to Cairo East" },
      { id: "act_008e", timestamp: "2026-06-15T13:00:00Z", source: "bosta", description: "Delivered to Karim Mostafa" },
      { id: "act_008f", timestamp: "2026-06-15T13:00:00Z", source: "bosta", description: "COD EGP 350.00 collected" },
    ],
  },
  {
    id: "ord_009",
    novaOsNumber: 9,
    orderNumber: "1009",
    shopifyOrderId: "5678901009",
    bostaTrackingNumber: "BOS-100200309",
    bostaDeliveryId: "DEL-A00009",
    customerName: "Hana Zaki",
    customerEmail: "hana.z@outlook.com",
    customerPhone: "+20 111 901 2345",
    customerAddress: "12 El-Geish Ave",
    customerCity: "Alexandria",
    customerZone: "Sidi Gaber",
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
    codAmount: "1150.00",
    codCollected: "1150.00",
    shippingZone: "Alexandria",
    shippingRate: "45.00",
    deliveryAttempts: 2,
    receiverName: "Hana Zaki",
    receiverPhone: "+20 111 901 2345",
    deliveryAddress: "12 El-Geish Ave, Sidi Gaber, Alexandria",
    shippedAt: "2026-06-12T11:00:00Z",
    deliveredAt: "2026-06-14T16:00:00Z",
    pickupDate: "2026-06-12T10:00:00Z",
    awbPdfUrl: "/awb/BOS-100200309.pdf",
    refundReason: null,
    refundAmount: null,
    refundedAt: null,
    lineItems: [
      { id: "li_009a", title: "Floral Maxi Skirt", variantTitle: "Yellow / S", sku: "FMS-YEL-S", quantity: 1, unitPrice: "350.00", totalPrice: "350.00", unitCogs: "70.00", attributedAdCost: "12.00", grossMargin: "76.6", netContribution: "268.00" },
      { id: "li_009b", title: "Embroidered Kaftan", variantTitle: "Blue / M", sku: "EK-BLU-M", quantity: 1, unitPrice: "700.00", totalPrice: "700.00", unitCogs: "190.00", attributedAdCost: "18.00", grossMargin: "70.3", netContribution: "492.00" },
    ],
    activityLog: [
      { id: "act_009a", timestamp: "2026-06-12T09:45:00Z", source: "shopify", description: "Order #1009 created" },
      { id: "act_009b", timestamp: "2026-06-12T09:45:05Z", source: "nova_os", description: "Synced as NOS-0009" },
      { id: "act_009c", timestamp: "2026-06-12T10:00:00Z", source: "bosta", description: "Shipment BOS-100200309 picked up" },
      { id: "act_009d", timestamp: "2026-06-13T09:00:00Z", source: "bosta", description: "Delivery attempt 1 - customer not available" },
      { id: "act_009e", timestamp: "2026-06-14T16:00:00Z", source: "bosta", description: "Delivered to Hana Zaki on attempt 2" },
      { id: "act_009f", timestamp: "2026-06-14T16:00:00Z", source: "bosta", description: "COD EGP 1,150.00 collected" },
    ],
  },
  {
    id: "ord_010",
    novaOsNumber: 10,
    orderNumber: "1010",
    shopifyOrderId: "5678901010",
    bostaTrackingNumber: "BOS-100200310",
    bostaDeliveryId: "DEL-A00010",
    customerName: "Tamer Adel",
    customerEmail: "tamer.adel@yahoo.com",
    customerPhone: "+20 122 012 3456",
    customerAddress: "3 El-Batal Ahmed Abdel Aziz St",
    customerCity: "Giza",
    customerZone: "Dokki",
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
    codAmount: "900.00",
    codCollected: "650.00",
    shippingZone: "Giza",
    shippingRate: "40.00",
    deliveryAttempts: 1,
    receiverName: "Tamer Adel",
    receiverPhone: "+20 122 012 3456",
    deliveryAddress: "3 El-Batal Ahmed Abdel Aziz St, Dokki, Giza",
    shippedAt: "2026-06-11T08:30:00Z",
    deliveredAt: "2026-06-13T12:00:00Z",
    pickupDate: "2026-06-11T08:00:00Z",
    awbPdfUrl: "/awb/BOS-100200310.pdf",
    refundReason: "Defective item returned",
    refundAmount: "250.00",
    refundedAt: "2026-06-15T10:00:00Z",
    lineItems: [
      { id: "li_010a", title: "Classic Cotton T-Shirt", variantTitle: "White / L", sku: "CCT-WHT-L", quantity: 1, unitPrice: "250.00", totalPrice: "250.00", unitCogs: "50.00", attributedAdCost: "10.00", grossMargin: "76.0", netContribution: "190.00" },
      { id: "li_010b", title: "Slim Fit Chinos", variantTitle: "Khaki / 34", sku: "SFC-KHK-34", quantity: 1, unitPrice: "450.00", totalPrice: "450.00", unitCogs: "90.00", attributedAdCost: "15.00", grossMargin: "76.7", netContribution: "345.00" },
      { id: "li_010c", title: "Straw Beach Tote", variantTitle: "Natural / One Size", sku: "SBT-NAT-OS", quantity: 1, unitPrice: "100.00", totalPrice: "100.00", unitCogs: "45.00", attributedAdCost: "5.00", grossMargin: "50.0", netContribution: "50.00" },
    ],
    activityLog: [
      { id: "act_010a", timestamp: "2026-06-11T12:15:00Z", source: "shopify", description: "Order #1010 created" },
      { id: "act_010b", timestamp: "2026-06-11T12:15:05Z", source: "nova_os", description: "Synced as NOS-0010" },
      { id: "act_010c", timestamp: "2026-06-11T08:00:00Z", source: "bosta", description: "Shipment BOS-100200310 picked up" },
      { id: "act_010d", timestamp: "2026-06-13T12:00:00Z", source: "bosta", description: "Delivered to Tamer Adel" },
      { id: "act_010e", timestamp: "2026-06-15T10:00:00Z", source: "shopify", description: "Partial refund: EGP 250.00 (defective item)" },
      { id: "act_010f", timestamp: "2026-06-15T10:00:05Z", source: "nova_os", description: "Financial status updated to partially_refunded" },
    ],
  },
  {
    id: "ord_011",
    novaOsNumber: 11,
    orderNumber: "1011",
    shopifyOrderId: "5678901011",
    bostaTrackingNumber: "BOS-100200311",
    bostaDeliveryId: "DEL-A00011",
    customerName: "Layla Mahmoud",
    customerEmail: "layla.m@gmail.com",
    customerPhone: "+20 100 234 5678",
    customerAddress: "27 Ramses St, Floor 6",
    customerCity: "Cairo",
    customerZone: "Abbassia",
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
    codAmount: "1350.00",
    codCollected: "1350.00",
    shippingZone: "Cairo Central",
    shippingRate: "35.00",
    deliveryAttempts: 1,
    receiverName: "Layla Mahmoud",
    receiverPhone: "+20 100 234 5678",
    deliveryAddress: "27 Ramses St, Floor 6, Abbassia, Cairo",
    shippedAt: "2026-06-10T09:00:00Z",
    deliveredAt: "2026-06-12T15:00:00Z",
    pickupDate: "2026-06-10T08:00:00Z",
    awbPdfUrl: "/awb/BOS-100200311.pdf",
    refundReason: null,
    refundAmount: null,
    refundedAt: null,
    lineItems: [
      { id: "li_011a", title: "Denim Jacket", variantTitle: "Indigo / M", sku: "DJ-IND-M", quantity: 1, unitPrice: "950.00", totalPrice: "950.00", unitCogs: "300.00", attributedAdCost: "22.00", grossMargin: "66.1", netContribution: "628.00" },
      { id: "li_011b", title: "Classic Cotton T-Shirt", variantTitle: "Black / M", sku: "CCT-BLK-M", quantity: 1, unitPrice: "250.00", totalPrice: "250.00", unitCogs: "50.00", attributedAdCost: "10.00", grossMargin: "76.0", netContribution: "190.00" },
    ],
    activityLog: [
      { id: "act_011a", timestamp: "2026-06-10T15:30:00Z", source: "shopify", description: "Order #1011 created" },
      { id: "act_011b", timestamp: "2026-06-10T15:30:04Z", source: "nova_os", description: "Synced as NOS-0011" },
      { id: "act_011c", timestamp: "2026-06-10T08:00:00Z", source: "bosta", description: "Shipment BOS-100200311 picked up" },
      { id: "act_011d", timestamp: "2026-06-12T15:00:00Z", source: "bosta", description: "Delivered to Layla Mahmoud" },
      { id: "act_011e", timestamp: "2026-06-12T15:00:00Z", source: "bosta", description: "COD EGP 1,350.00 collected" },
    ],
  },
  {
    id: "ord_012",
    novaOsNumber: 12,
    orderNumber: "1012",
    shopifyOrderId: "5678901012",
    bostaTrackingNumber: "BOS-100200312",
    bostaDeliveryId: "DEL-A00012",
    customerName: "Adel Gamal",
    customerEmail: "adel.gamal@gmail.com",
    customerPhone: "+20 112 345 6789",
    customerAddress: "8 El-Gomhoreya St",
    customerCity: "Tanta",
    customerZone: "El-Mahalla",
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
    codCollected: "0.00",
    shippingZone: "Delta",
    shippingRate: "50.00",
    deliveryAttempts: 0,
    receiverName: null,
    receiverPhone: null,
    deliveryAddress: "8 El-Gomhoreya St, El-Mahalla, Tanta",
    shippedAt: null,
    deliveredAt: null,
    pickupDate: null,
    awbPdfUrl: "/awb/BOS-100200312.pdf",
    refundReason: null,
    refundAmount: null,
    refundedAt: null,
    lineItems: [
      { id: "li_012a", title: "Canvas Sneakers", variantTitle: "Black / 42", sku: "CS-BLK-42", quantity: 1, unitPrice: "500.00", totalPrice: "500.00", unitCogs: "150.00", attributedAdCost: "18.00", grossMargin: "66.4", netContribution: "332.00" },
    ],
    activityLog: [
      { id: "act_012a", timestamp: "2026-06-09T08:00:00Z", source: "shopify", description: "Order #1012 created (COD)" },
      { id: "act_012b", timestamp: "2026-06-09T08:00:04Z", source: "nova_os", description: "Synced as NOS-0012" },
      { id: "act_012c", timestamp: "2026-06-09T08:30:00Z", source: "bosta", description: "Shipment BOS-100200312 created, awaiting pickup" },
      { id: "act_012d", timestamp: "2026-06-09T09:00:00Z", source: "nova_os", description: "COD amount set: EGP 600.00" },
    ],
  },
  {
    id: "ord_013",
    novaOsNumber: 13,
    orderNumber: "1013",
    shopifyOrderId: "5678901013",
    bostaTrackingNumber: "BOS-100200313",
    bostaDeliveryId: "DEL-A00013",
    customerName: "Dina Roshdy",
    customerEmail: "dina.r@yahoo.com",
    customerPhone: "+20 101 456 7890",
    customerAddress: "60 El-Merghany St",
    customerCity: "Cairo",
    customerZone: "Heliopolis",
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
    codAmount: "1550.00",
    codCollected: "0.00",
    shippingZone: "Cairo East",
    shippingRate: "35.00",
    deliveryAttempts: 2,
    receiverName: null,
    receiverPhone: null,
    deliveryAddress: "60 El-Merghany St, Heliopolis, Cairo",
    shippedAt: "2026-06-08T14:00:00Z",
    deliveredAt: null,
    pickupDate: "2026-06-08T12:00:00Z",
    awbPdfUrl: "/awb/BOS-100200313.pdf",
    refundReason: null,
    refundAmount: null,
    refundedAt: null,
    lineItems: [
      { id: "li_013a", title: "Leather Crossbody Bag", variantTitle: "Tan / One Size", sku: "LCB-TAN-OS", quantity: 1, unitPrice: "850.00", totalPrice: "850.00", unitCogs: "280.00", attributedAdCost: "20.00", grossMargin: "64.7", netContribution: "550.00" },
      { id: "li_013b", title: "Floral Maxi Skirt", variantTitle: "Pink / L", sku: "FMS-PNK-L", quantity: 1, unitPrice: "350.00", totalPrice: "350.00", unitCogs: "70.00", attributedAdCost: "12.00", grossMargin: "76.6", netContribution: "268.00" },
      { id: "li_013c", title: "Silk Scarf", variantTitle: "Red / One Size", sku: "SS-RED-OS", quantity: 1, unitPrice: "200.00", totalPrice: "200.00", unitCogs: "60.00", attributedAdCost: "8.00", grossMargin: "66.0", netContribution: "132.00" },
    ],
    activityLog: [
      { id: "act_013a", timestamp: "2026-06-08T11:20:00Z", source: "shopify", description: "Order #1013 created" },
      { id: "act_013b", timestamp: "2026-06-08T11:20:05Z", source: "nova_os", description: "Synced as NOS-0013" },
      { id: "act_013c", timestamp: "2026-06-08T12:00:00Z", source: "bosta", description: "Shipment BOS-100200313 picked up" },
      { id: "act_013d", timestamp: "2026-06-08T14:00:00Z", source: "bosta", description: "In transit to Cairo East" },
      { id: "act_013e", timestamp: "2026-06-09T11:00:00Z", source: "bosta", description: "Delivery attempt 1 - recipient unavailable" },
      { id: "act_013f", timestamp: "2026-06-10T14:00:00Z", source: "bosta", description: "Delivery attempt 2 - rescheduled by customer" },
    ],
  },
  {
    id: "ord_014",
    novaOsNumber: 14,
    orderNumber: "1014",
    shopifyOrderId: "5678901014",
    bostaTrackingNumber: null,
    bostaDeliveryId: null,
    customerName: "Amr Shawky",
    customerEmail: "amr.shawky@hotmail.com",
    customerPhone: "+20 115 567 8901",
    customerAddress: "5 Sharia Cleopatra, Apt 2A",
    customerCity: "Cairo",
    customerZone: "Heliopolis",
    placedAt: "2026-06-07T14:50:00Z",
    totalPrice: "450.00",
    subtotalPrice: "350.00",
    totalDiscounts: "0.00",
    totalShipping: "100.00",
    currency: "EGP",
    status: "cancelled",
    financialStatus: "refunded",
    fulfillmentStatus: null,
    shipmentStatus: null,
    codAmount: "0.00",
    codCollected: "0.00",
    shippingZone: null,
    shippingRate: null,
    deliveryAttempts: 0,
    receiverName: null,
    receiverPhone: null,
    deliveryAddress: null,
    shippedAt: null,
    deliveredAt: null,
    pickupDate: null,
    awbPdfUrl: null,
    refundReason: "Duplicate order",
    refundAmount: "450.00",
    refundedAt: "2026-06-08T08:00:00Z",
    lineItems: [
      { id: "li_014a", title: "Floral Maxi Skirt", variantTitle: "Yellow / M", sku: "FMS-YEL-M", quantity: 1, unitPrice: "350.00", totalPrice: "350.00", unitCogs: "70.00", attributedAdCost: "14.00", grossMargin: "76.0", netContribution: "266.00" },
    ],
    activityLog: [
      { id: "act_014a", timestamp: "2026-06-07T14:50:00Z", source: "shopify", description: "Order #1014 created" },
      { id: "act_014b", timestamp: "2026-06-07T14:50:03Z", source: "nova_os", description: "Synced as NOS-0014" },
      { id: "act_014c", timestamp: "2026-06-08T08:00:00Z", source: "shopify", description: "Full refund issued: EGP 450.00 (duplicate order)" },
      { id: "act_014d", timestamp: "2026-06-08T08:00:05Z", source: "nova_os", description: "Order status updated to cancelled" },
    ],
  },
  {
    id: "ord_015",
    novaOsNumber: 15,
    orderNumber: "1015",
    shopifyOrderId: "5678901015",
    bostaTrackingNumber: "BOS-100200315",
    bostaDeliveryId: "DEL-A00015",
    customerName: "Mariam Fathi",
    customerEmail: "mariam.fathi@gmail.com",
    customerPhone: "+20 100 678 9012",
    customerAddress: "14 El-Galaa St, Building C",
    customerCity: "Cairo",
    customerZone: "Zamalek",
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
    codAmount: "0.00",
    codCollected: "0.00",
    shippingZone: "Cairo Central",
    shippingRate: "35.00",
    deliveryAttempts: 1,
    receiverName: "Mariam Fathi",
    receiverPhone: "+20 100 678 9012",
    deliveryAddress: "14 El-Galaa St, Building C, Zamalek, Cairo",
    shippedAt: "2026-06-06T11:00:00Z",
    deliveredAt: "2026-06-09T10:00:00Z",
    pickupDate: "2026-06-06T10:30:00Z",
    awbPdfUrl: "/awb/BOS-100200315.pdf",
    refundReason: null,
    refundAmount: null,
    refundedAt: null,
    lineItems: [
      { id: "li_015a", title: "Denim Jacket", variantTitle: "Indigo / S", sku: "DJ-IND-S", quantity: 1, unitPrice: "950.00", totalPrice: "950.00", unitCogs: "310.00", attributedAdCost: "25.00", grossMargin: "64.7", netContribution: "615.00" },
      { id: "li_015b", title: "Summer Linen Dress", variantTitle: "White / M", sku: "SLD-WHT-M", quantity: 1, unitPrice: "550.00", totalPrice: "550.00", unitCogs: "125.00", attributedAdCost: "18.00", grossMargin: "74.0", netContribution: "407.00" },
      { id: "li_015c", title: "Embroidered Kaftan", variantTitle: "Red / L", sku: "EK-RED-L", quantity: 1, unitPrice: "700.00", totalPrice: "700.00", unitCogs: "195.00", attributedAdCost: "15.00", grossMargin: "70.0", netContribution: "490.00" },
    ],
    activityLog: [
      { id: "act_015a", timestamp: "2026-06-06T10:10:00Z", source: "shopify", description: "Order #1015 created" },
      { id: "act_015b", timestamp: "2026-06-06T10:10:04Z", source: "nova_os", description: "Synced as NOS-0015" },
      { id: "act_015c", timestamp: "2026-06-06T10:30:00Z", source: "bosta", description: "Shipment BOS-100200315 picked up" },
      { id: "act_015d", timestamp: "2026-06-06T11:00:00Z", source: "bosta", description: "In transit to Cairo Central" },
      { id: "act_015e", timestamp: "2026-06-09T10:00:00Z", source: "bosta", description: "Delivered to Mariam Fathi" },
      { id: "act_015f", timestamp: "2026-06-09T10:00:00Z", source: "shopify", description: "Order marked as fulfilled" },
    ],
  },
  {
    id: "ord_016",
    novaOsNumber: 16,
    orderNumber: "1016",
    shopifyOrderId: "5678901016",
    bostaTrackingNumber: "BOS-100200316",
    bostaDeliveryId: "DEL-A00016",
    customerName: "Hassan Ali",
    customerEmail: "hassan.ali@gmail.com",
    customerPhone: "+20 111 789 0123",
    customerAddress: "31 Ahmed Orabi St",
    customerCity: "Giza",
    customerZone: "Mohandessin",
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
    codAmount: "750.00",
    codCollected: "0.00",
    shippingZone: "Giza",
    shippingRate: "40.00",
    deliveryAttempts: 3,
    receiverName: null,
    receiverPhone: null,
    deliveryAddress: "31 Ahmed Orabi St, Mohandessin, Giza",
    shippedAt: "2026-06-05T10:00:00Z",
    deliveredAt: null,
    pickupDate: "2026-06-05T09:00:00Z",
    awbPdfUrl: "/awb/BOS-100200316.pdf",
    refundReason: "Wrong size delivered",
    refundAmount: "750.00",
    refundedAt: "2026-06-12T11:00:00Z",
    lineItems: [
      { id: "li_016a", title: "Slim Fit Chinos", variantTitle: "Navy / 30", sku: "SFC-NVY-30", quantity: 1, unitPrice: "450.00", totalPrice: "450.00", unitCogs: "95.00", attributedAdCost: "15.00", grossMargin: "75.6", netContribution: "340.00" },
      { id: "li_016b", title: "Classic Cotton T-Shirt", variantTitle: "White / S", sku: "CCT-WHT-S", quantity: 1, unitPrice: "250.00", totalPrice: "250.00", unitCogs: "50.00", attributedAdCost: "10.00", grossMargin: "76.0", netContribution: "190.00" },
    ],
    activityLog: [
      { id: "act_016a", timestamp: "2026-06-05T18:30:00Z", source: "shopify", description: "Order #1016 created" },
      { id: "act_016b", timestamp: "2026-06-05T18:30:04Z", source: "nova_os", description: "Synced as NOS-0016" },
      { id: "act_016c", timestamp: "2026-06-05T09:00:00Z", source: "bosta", description: "Shipment BOS-100200316 picked up" },
      { id: "act_016d", timestamp: "2026-06-06T10:00:00Z", source: "bosta", description: "Delivery attempt 1 - wrong address" },
      { id: "act_016e", timestamp: "2026-06-07T14:00:00Z", source: "bosta", description: "Delivery attempt 2 - customer refused (wrong size)" },
      { id: "act_016f", timestamp: "2026-06-08T09:00:00Z", source: "bosta", description: "Delivery attempt 3 - returned to sender" },
      { id: "act_016g", timestamp: "2026-06-10T11:00:00Z", source: "bosta", description: "Package returned to warehouse" },
      { id: "act_016h", timestamp: "2026-06-12T11:00:00Z", source: "shopify", description: "Full refund issued: EGP 750.00" },
    ],
  },
  {
    id: "ord_017",
    novaOsNumber: 17,
    orderNumber: "1017",
    shopifyOrderId: "5678901017",
    bostaTrackingNumber: "BOS-100200317",
    bostaDeliveryId: "DEL-A00017",
    customerName: "Reem Nabil",
    customerEmail: "reem.n@outlook.com",
    customerPhone: "+20 122 890 1234",
    customerAddress: "22 Fouad St",
    customerCity: "Alexandria",
    customerZone: "Mansheya",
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
    codAmount: "480.00",
    codCollected: "480.00",
    shippingZone: "Alexandria",
    shippingRate: "45.00",
    deliveryAttempts: 1,
    receiverName: "Reem Nabil",
    receiverPhone: "+20 122 890 1234",
    deliveryAddress: "22 Fouad St, Mansheya, Alexandria",
    shippedAt: "2026-06-04T08:00:00Z",
    deliveredAt: "2026-06-07T11:30:00Z",
    pickupDate: "2026-06-04T07:30:00Z",
    awbPdfUrl: "/awb/BOS-100200317.pdf",
    refundReason: null,
    refundAmount: null,
    refundedAt: null,
    lineItems: [
      { id: "li_017a", title: "Straw Beach Tote", variantTitle: "Natural / One Size", sku: "SBT-NAT-OS", quantity: 1, unitPrice: "230.00", totalPrice: "230.00", unitCogs: "45.00", attributedAdCost: "8.00", grossMargin: "77.0", netContribution: "177.00" },
      { id: "li_017b", title: "Silk Scarf", variantTitle: "Blue / One Size", sku: "SS-BLU-OS", quantity: 1, unitPrice: "200.00", totalPrice: "200.00", unitCogs: "40.00", attributedAdCost: "8.00", grossMargin: "76.0", netContribution: "152.00" },
    ],
    activityLog: [
      { id: "act_017a", timestamp: "2026-06-04T07:00:00Z", source: "shopify", description: "Order #1017 created" },
      { id: "act_017b", timestamp: "2026-06-04T07:00:04Z", source: "nova_os", description: "Synced as NOS-0017" },
      { id: "act_017c", timestamp: "2026-06-04T07:30:00Z", source: "bosta", description: "Shipment BOS-100200317 picked up" },
      { id: "act_017d", timestamp: "2026-06-04T08:00:00Z", source: "bosta", description: "In transit to Alexandria" },
      { id: "act_017e", timestamp: "2026-06-07T11:30:00Z", source: "bosta", description: "Delivered to Reem Nabil" },
      { id: "act_017f", timestamp: "2026-06-07T11:30:00Z", source: "bosta", description: "COD EGP 480.00 collected" },
    ],
  },
  {
    id: "ord_018",
    novaOsNumber: 18,
    orderNumber: "1018",
    shopifyOrderId: "5678901018",
    bostaTrackingNumber: "BOS-100200318",
    bostaDeliveryId: "DEL-A00018",
    customerName: "Khaled Youssef",
    customerEmail: "khaled.y@gmail.com",
    customerPhone: "+20 100 901 2345",
    customerAddress: "11 El-Thawra St",
    customerCity: "Cairo",
    customerZone: "Heliopolis",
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
    codAmount: "1200.00",
    codCollected: "0.00",
    shippingZone: "Cairo East",
    shippingRate: "35.00",
    deliveryAttempts: 0,
    receiverName: null,
    receiverPhone: null,
    deliveryAddress: "11 El-Thawra St, Heliopolis, Cairo",
    shippedAt: "2026-06-03T15:00:00Z",
    deliveredAt: null,
    pickupDate: "2026-06-03T14:00:00Z",
    awbPdfUrl: "/awb/BOS-100200318.pdf",
    refundReason: null,
    refundAmount: null,
    refundedAt: null,
    lineItems: [
      { id: "li_018a", title: "Canvas Sneakers", variantTitle: "White / 44", sku: "CS-WHT-44", quantity: 1, unitPrice: "600.00", totalPrice: "600.00", unitCogs: "185.00", attributedAdCost: "20.00", grossMargin: "65.8", netContribution: "395.00" },
      { id: "li_018b", title: "Classic Cotton T-Shirt", variantTitle: "Grey / M", sku: "CCT-GRY-M", quantity: 2, unitPrice: "250.00", totalPrice: "500.00", unitCogs: "50.00", attributedAdCost: "10.00", grossMargin: "76.0", netContribution: "380.00" },
    ],
    activityLog: [
      { id: "act_018a", timestamp: "2026-06-03T13:45:00Z", source: "shopify", description: "Order #1018 created" },
      { id: "act_018b", timestamp: "2026-06-03T13:45:05Z", source: "nova_os", description: "Synced as NOS-0018" },
      { id: "act_018c", timestamp: "2026-06-03T14:00:00Z", source: "bosta", description: "Shipment BOS-100200318 picked up from warehouse" },
      { id: "act_018d", timestamp: "2026-06-03T15:00:00Z", source: "bosta", description: "In transit to Cairo East" },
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
// Shipments mock data (Bosta-aligned)
// ===========================================================================

export type ShipmentStatusCategory =
  | "new"
  | "in_progress"
  | "unclear_address"
  | "returns_on_way"
  | "awaiting_action"
  | "successful"
  | "unsuccessful"
  | "rejected_returns"
  | "fulfilled";

export type CollectionMethod = "cod" | "paid_online" | "no_collection";
export type PaymentStatus = "paid" | "not_applicable" | "pending";
export type PackageSize = "small" | "medium" | "large";
export type ShipmentType = "deliver" | "return";

export interface MockShipment {
  id: string;
  bostaOrderId: string;
  novaOsNumber: number;
  shopifyOrderNumber: string;
  type: ShipmentType;
  packageSize: PackageSize;
  customerName: string;
  customerPhone: string;
  customerCity: string;
  customerZone: string;
  customerAddress: string;
  collectionAmount: string;
  collectionMethod: CollectionMethod;
  flexShipFees: string;
  paymentStatus: PaymentStatus;
  status: string;
  statusCategory: ShipmentStatusCategory;
  attempts: number;
  maxAttempts: number;
  estimatedDelivery: string;
  maxDelivery: string;
  isPrinted: boolean;
  createdAt: string;
  lastUpdate: string;
  shippedAt: string | null;
  deliveredAt: string | null;
  trackingNumber: string;
  receiverName: string | null;
  receiverPhone: string | null;
  deliveryNotes: string | null;
}

export const mockShipments: MockShipment[] = [
  {
    id: "shp_001", bostaOrderId: "7284619350", novaOsNumber: 1, shopifyOrderNumber: "#1001",
    type: "deliver", packageSize: "medium", customerName: "Ahmed Hassan", customerPhone: "+20 100 123 4567",
    customerCity: "Cairo", customerZone: "Downtown", customerAddress: "15 El-Tahrir St, Apt 4B",
    collectionAmount: "0.00", collectionMethod: "paid_online", flexShipFees: "65.00",
    paymentStatus: "paid", status: "delivered", statusCategory: "successful",
    attempts: 1, maxAttempts: 3, estimatedDelivery: "2026-06-19", maxDelivery: "2026-06-20",
    isPrinted: true, createdAt: "2026-06-17T16:00:00Z", lastUpdate: "2026-06-19T14:30:00Z",
    shippedAt: "2026-06-18T08:00:00Z", deliveredAt: "2026-06-19T14:30:00Z",
    trackingNumber: "BOS-100200301", receiverName: "Ahmed Hassan", receiverPhone: "+20 100 123 4567",
    deliveryNotes: null,
  },
  {
    id: "shp_002", bostaOrderId: "7284619351", novaOsNumber: 2, shopifyOrderNumber: "#1002",
    type: "deliver", packageSize: "small", customerName: "Sara Ibrahim", customerPhone: "+20 111 234 5678",
    customerCity: "Alexandria", customerZone: "Miami", customerAddress: "28 Corniche El-Nil, Floor 3",
    collectionAmount: "780.00", collectionMethod: "cod", flexShipFees: "85.00",
    paymentStatus: "pending", status: "new", statusCategory: "new",
    attempts: 0, maxAttempts: 3, estimatedDelivery: "2026-06-22", maxDelivery: "2026-06-24",
    isPrinted: false, createdAt: "2026-06-19T15:00:00Z", lastUpdate: "2026-06-19T15:00:00Z",
    shippedAt: null, deliveredAt: null,
    trackingNumber: "BOS-100200302", receiverName: null, receiverPhone: null,
    deliveryNotes: "Ring doorbell twice",
  },
  {
    id: "shp_003", bostaOrderId: "7284619352", novaOsNumber: 3, shopifyOrderNumber: "#1003",
    type: "deliver", packageSize: "large", customerName: "Mohamed Farid", customerPhone: "+20 122 345 6789",
    customerCity: "Giza", customerZone: "Mohandessin", customerAddress: "7 Gameat El-Dowal St",
    collectionAmount: "1920.00", collectionMethod: "cod", flexShipFees: "95.00",
    paymentStatus: "pending", status: "heading_to_customer", statusCategory: "in_progress",
    attempts: 0, maxAttempts: 3, estimatedDelivery: "2026-06-21", maxDelivery: "2026-06-23",
    isPrinted: true, createdAt: "2026-06-18T12:00:00Z", lastUpdate: "2026-06-20T09:00:00Z",
    shippedAt: "2026-06-19T08:00:00Z", deliveredAt: null,
    trackingNumber: "BOS-100200303", receiverName: null, receiverPhone: null,
    deliveryNotes: null,
  },
  {
    id: "shp_004", bostaOrderId: "7284619353", novaOsNumber: 4, shopifyOrderNumber: "#1004",
    type: "deliver", packageSize: "small", customerName: "Nour El-Din", customerPhone: "+20 100 456 7890",
    customerCity: "Mansoura", customerZone: "El-Mashaya", customerAddress: "42 El-Horreya Ave, Apt 12",
    collectionAmount: "650.00", collectionMethod: "cod", flexShipFees: "105.00",
    paymentStatus: "pending", status: "rescheduled", statusCategory: "in_progress",
    attempts: 1, maxAttempts: 3, estimatedDelivery: "2026-06-22", maxDelivery: "2026-06-24",
    isPrinted: true, createdAt: "2026-06-17T09:00:00Z", lastUpdate: "2026-06-20T14:00:00Z",
    shippedAt: "2026-06-17T10:00:00Z", deliveredAt: null,
    trackingNumber: "BOS-100200304", receiverName: null, receiverPhone: null,
    deliveryNotes: "Customer requested afternoon delivery",
  },
  {
    id: "shp_005", bostaOrderId: "7284619354", novaOsNumber: 5, shopifyOrderNumber: "#1005",
    type: "deliver", packageSize: "medium", customerName: "Yasmine Khalil", customerPhone: "+20 112 567 8901",
    customerCity: "Cairo", customerZone: "Nasr City", customerAddress: "9 Salah Salem St, Villa 3",
    collectionAmount: "0.00", collectionMethod: "paid_online", flexShipFees: "65.00",
    paymentStatus: "paid", status: "delivered", statusCategory: "successful",
    attempts: 1, maxAttempts: 3, estimatedDelivery: "2026-06-18", maxDelivery: "2026-06-19",
    isPrinted: true, createdAt: "2026-06-16T08:30:00Z", lastUpdate: "2026-06-18T10:45:00Z",
    shippedAt: "2026-06-16T14:00:00Z", deliveredAt: "2026-06-18T10:45:00Z",
    trackingNumber: "BOS-100200305", receiverName: "Yasmine Khalil", receiverPhone: "+20 112 567 8901",
    deliveryNotes: null,
  },
  {
    id: "shp_006", bostaOrderId: "7284619355", novaOsNumber: 7, shopifyOrderNumber: "#1007",
    type: "deliver", packageSize: "large", customerName: "Fatma Abdel-Aal", customerPhone: "+20 115 789 0123",
    customerCity: "Cairo", customerZone: "Maadi", customerAddress: "18 El-Nasr Road, Block 5",
    collectionAmount: "1680.00", collectionMethod: "cod", flexShipFees: "75.00",
    paymentStatus: "pending", status: "heading_to_customer", statusCategory: "in_progress",
    attempts: 0, maxAttempts: 3, estimatedDelivery: "2026-06-21", maxDelivery: "2026-06-22",
    isPrinted: true, createdAt: "2026-06-14T11:00:00Z", lastUpdate: "2026-06-20T08:00:00Z",
    shippedAt: "2026-06-14T14:00:00Z", deliveredAt: null,
    trackingNumber: "BOS-100200307", receiverName: null, receiverPhone: null,
    deliveryNotes: null,
  },
  {
    id: "shp_007", bostaOrderId: "7284619356", novaOsNumber: 8, shopifyOrderNumber: "#1008",
    type: "deliver", packageSize: "small", customerName: "Karim Mostafa", customerPhone: "+20 100 890 1234",
    customerCity: "Cairo", customerZone: "Nasr City", customerAddress: "55 Abbas El-Akkad St",
    collectionAmount: "350.00", collectionMethod: "cod", flexShipFees: "60.00",
    paymentStatus: "paid", status: "delivered", statusCategory: "successful",
    attempts: 1, maxAttempts: 3, estimatedDelivery: "2026-06-14", maxDelivery: "2026-06-15",
    isPrinted: true, createdAt: "2026-06-13T09:00:00Z", lastUpdate: "2026-06-15T13:00:00Z",
    shippedAt: "2026-06-13T10:00:00Z", deliveredAt: "2026-06-15T13:00:00Z",
    trackingNumber: "BOS-100200308", receiverName: "Karim Mostafa", receiverPhone: "+20 100 890 1234",
    deliveryNotes: null,
  },
  {
    id: "shp_008", bostaOrderId: "7284619357", novaOsNumber: 9, shopifyOrderNumber: "#1009",
    type: "deliver", packageSize: "medium", customerName: "Hana Zaki", customerPhone: "+20 111 901 2345",
    customerCity: "Alexandria", customerZone: "Sidi Gaber", customerAddress: "12 El-Geish Ave",
    collectionAmount: "1150.00", collectionMethod: "cod", flexShipFees: "85.00",
    paymentStatus: "paid", status: "delivered", statusCategory: "successful",
    attempts: 2, maxAttempts: 3, estimatedDelivery: "2026-06-13", maxDelivery: "2026-06-14",
    isPrinted: true, createdAt: "2026-06-12T10:00:00Z", lastUpdate: "2026-06-14T16:00:00Z",
    shippedAt: "2026-06-12T11:00:00Z", deliveredAt: "2026-06-14T16:00:00Z",
    trackingNumber: "BOS-100200309", receiverName: "Hana Zaki", receiverPhone: "+20 111 901 2345",
    deliveryNotes: null,
  },
  {
    id: "shp_009", bostaOrderId: "7284619358", novaOsNumber: 10, shopifyOrderNumber: "#1010",
    type: "deliver", packageSize: "medium", customerName: "Tamer Adel", customerPhone: "+20 122 012 3456",
    customerCity: "Giza", customerZone: "Dokki", customerAddress: "3 El-Batal Ahmed Abdel Aziz St",
    collectionAmount: "900.00", collectionMethod: "cod", flexShipFees: "70.00",
    paymentStatus: "paid", status: "delivered", statusCategory: "successful",
    attempts: 1, maxAttempts: 3, estimatedDelivery: "2026-06-12", maxDelivery: "2026-06-13",
    isPrinted: true, createdAt: "2026-06-11T08:00:00Z", lastUpdate: "2026-06-13T12:00:00Z",
    shippedAt: "2026-06-11T08:30:00Z", deliveredAt: "2026-06-13T12:00:00Z",
    trackingNumber: "BOS-100200310", receiverName: "Tamer Adel", receiverPhone: "+20 122 012 3456",
    deliveryNotes: null,
  },
  {
    id: "shp_010", bostaOrderId: "7284619359", novaOsNumber: 11, shopifyOrderNumber: "#1011",
    type: "deliver", packageSize: "medium", customerName: "Layla Mahmoud", customerPhone: "+20 100 234 5678",
    customerCity: "Cairo", customerZone: "Abbassia", customerAddress: "27 Ramses St, Floor 6",
    collectionAmount: "1350.00", collectionMethod: "cod", flexShipFees: "65.00",
    paymentStatus: "paid", status: "delivered", statusCategory: "successful",
    attempts: 1, maxAttempts: 3, estimatedDelivery: "2026-06-11", maxDelivery: "2026-06-12",
    isPrinted: true, createdAt: "2026-06-10T08:00:00Z", lastUpdate: "2026-06-12T15:00:00Z",
    shippedAt: "2026-06-10T09:00:00Z", deliveredAt: "2026-06-12T15:00:00Z",
    trackingNumber: "BOS-100200311", receiverName: "Layla Mahmoud", receiverPhone: "+20 100 234 5678",
    deliveryNotes: null,
  },
  {
    id: "shp_011", bostaOrderId: "7284619360", novaOsNumber: 12, shopifyOrderNumber: "#1012",
    type: "deliver", packageSize: "small", customerName: "Adel Gamal", customerPhone: "+20 112 345 6789",
    customerCity: "Tanta", customerZone: "El-Mahalla", customerAddress: "8 El-Gomhoreya St",
    collectionAmount: "600.00", collectionMethod: "cod", flexShipFees: "110.00",
    paymentStatus: "pending", status: "new", statusCategory: "new",
    attempts: 0, maxAttempts: 3, estimatedDelivery: "2026-06-23", maxDelivery: "2026-06-25",
    isPrinted: false, createdAt: "2026-06-20T08:30:00Z", lastUpdate: "2026-06-20T08:30:00Z",
    shippedAt: null, deliveredAt: null,
    trackingNumber: "BOS-100200312", receiverName: null, receiverPhone: null,
    deliveryNotes: null,
  },
  {
    id: "shp_012", bostaOrderId: "7284619361", novaOsNumber: 13, shopifyOrderNumber: "#1013",
    type: "deliver", packageSize: "medium", customerName: "Dina Roshdy", customerPhone: "+20 101 456 7890",
    customerCity: "Cairo", customerZone: "Heliopolis", customerAddress: "60 El-Merghany St",
    collectionAmount: "1550.00", collectionMethod: "cod", flexShipFees: "65.00",
    paymentStatus: "pending", status: "rescheduled", statusCategory: "in_progress",
    attempts: 2, maxAttempts: 3, estimatedDelivery: "2026-06-21", maxDelivery: "2026-06-22",
    isPrinted: true, createdAt: "2026-06-08T12:00:00Z", lastUpdate: "2026-06-20T14:00:00Z",
    shippedAt: "2026-06-08T14:00:00Z", deliveredAt: null,
    trackingNumber: "BOS-100200313", receiverName: null, receiverPhone: null,
    deliveryNotes: "Customer rescheduled twice - prefers morning delivery",
  },
  {
    id: "shp_013", bostaOrderId: "7284619362", novaOsNumber: 15, shopifyOrderNumber: "#1015",
    type: "deliver", packageSize: "large", customerName: "Mariam Fathi", customerPhone: "+20 100 678 9012",
    customerCity: "Cairo", customerZone: "Zamalek", customerAddress: "14 El-Galaa St, Building C",
    collectionAmount: "0.00", collectionMethod: "paid_online", flexShipFees: "75.00",
    paymentStatus: "paid", status: "delivered", statusCategory: "successful",
    attempts: 1, maxAttempts: 3, estimatedDelivery: "2026-06-08", maxDelivery: "2026-06-09",
    isPrinted: true, createdAt: "2026-06-06T10:00:00Z", lastUpdate: "2026-06-09T10:00:00Z",
    shippedAt: "2026-06-06T11:00:00Z", deliveredAt: "2026-06-09T10:00:00Z",
    trackingNumber: "BOS-100200315", receiverName: "Mariam Fathi", receiverPhone: "+20 100 678 9012",
    deliveryNotes: null,
  },
  {
    id: "shp_014", bostaOrderId: "7284619363", novaOsNumber: 16, shopifyOrderNumber: "#1016",
    type: "return", packageSize: "medium", customerName: "Hassan Ali", customerPhone: "+20 111 789 0123",
    customerCity: "Giza", customerZone: "Mohandessin", customerAddress: "31 Ahmed Orabi St",
    collectionAmount: "0.00", collectionMethod: "no_collection", flexShipFees: "70.00",
    paymentStatus: "not_applicable", status: "return_on_way", statusCategory: "returns_on_way",
    attempts: 3, maxAttempts: 3, estimatedDelivery: "2026-06-22", maxDelivery: "2026-06-23",
    isPrinted: true, createdAt: "2026-06-05T09:00:00Z", lastUpdate: "2026-06-20T11:00:00Z",
    shippedAt: "2026-06-05T10:00:00Z", deliveredAt: null,
    trackingNumber: "BOS-100200316", receiverName: null, receiverPhone: null,
    deliveryNotes: "Wrong size - customer refused",
  },
  {
    id: "shp_015", bostaOrderId: "7284619364", novaOsNumber: 17, shopifyOrderNumber: "#1017",
    type: "deliver", packageSize: "small", customerName: "Reem Nabil", customerPhone: "+20 122 890 1234",
    customerCity: "Alexandria", customerZone: "Mansheya", customerAddress: "22 Fouad St",
    collectionAmount: "480.00", collectionMethod: "cod", flexShipFees: "85.00",
    paymentStatus: "paid", status: "delivered", statusCategory: "successful",
    attempts: 1, maxAttempts: 3, estimatedDelivery: "2026-06-06", maxDelivery: "2026-06-07",
    isPrinted: true, createdAt: "2026-06-04T07:30:00Z", lastUpdate: "2026-06-07T11:30:00Z",
    shippedAt: "2026-06-04T08:00:00Z", deliveredAt: "2026-06-07T11:30:00Z",
    trackingNumber: "BOS-100200317", receiverName: "Reem Nabil", receiverPhone: "+20 122 890 1234",
    deliveryNotes: null,
  },
  {
    id: "shp_016", bostaOrderId: "7284619365", novaOsNumber: 18, shopifyOrderNumber: "#1018",
    type: "deliver", packageSize: "medium", customerName: "Khaled Youssef", customerPhone: "+20 100 901 2345",
    customerCity: "Cairo", customerZone: "Heliopolis", customerAddress: "11 El-Thawra St",
    collectionAmount: "1200.00", collectionMethod: "cod", flexShipFees: "65.00",
    paymentStatus: "pending", status: "heading_to_customer", statusCategory: "in_progress",
    attempts: 0, maxAttempts: 3, estimatedDelivery: "2026-06-21", maxDelivery: "2026-06-22",
    isPrinted: true, createdAt: "2026-06-03T14:00:00Z", lastUpdate: "2026-06-20T16:00:00Z",
    shippedAt: "2026-06-03T15:00:00Z", deliveredAt: null,
    trackingNumber: "BOS-100200318", receiverName: null, receiverPhone: null,
    deliveryNotes: null,
  },
  {
    id: "shp_017", bostaOrderId: "7284619366", novaOsNumber: 19, shopifyOrderNumber: "#1019",
    type: "deliver", packageSize: "small", customerName: "Nabila Abdalrahman", customerPhone: "+20 101 234 5670",
    customerCity: "Aswan", customerZone: "El-Sad", customerAddress: "5 Corniche El-Nil, Apt 8",
    collectionAmount: "2350.00", collectionMethod: "cod", flexShipFees: "120.00",
    paymentStatus: "pending", status: "unclear_address", statusCategory: "unclear_address",
    attempts: 1, maxAttempts: 3, estimatedDelivery: "2026-06-23", maxDelivery: "2026-06-25",
    isPrinted: true, createdAt: "2026-06-18T10:00:00Z", lastUpdate: "2026-06-20T09:30:00Z",
    shippedAt: "2026-06-19T07:00:00Z", deliveredAt: null,
    trackingNumber: "BOS-100200319", receiverName: null, receiverPhone: null,
    deliveryNotes: "Address incomplete - missing building number",
  },
  {
    id: "shp_018", bostaOrderId: "7284619367", novaOsNumber: 20, shopifyOrderNumber: "#1020",
    type: "deliver", packageSize: "medium", customerName: "Jolie Shehata", customerPhone: "+20 112 678 9012",
    customerCity: "Cairo", customerZone: "New Cairo", customerAddress: "42 Teseen St, Compound Sunrise",
    collectionAmount: "0.00", collectionMethod: "paid_online", flexShipFees: "65.00",
    paymentStatus: "paid", status: "fulfilled", statusCategory: "fulfilled",
    attempts: 1, maxAttempts: 3, estimatedDelivery: "2026-06-19", maxDelivery: "2026-06-20",
    isPrinted: true, createdAt: "2026-06-17T14:00:00Z", lastUpdate: "2026-06-19T16:00:00Z",
    shippedAt: "2026-06-18T09:00:00Z", deliveredAt: "2026-06-19T16:00:00Z",
    trackingNumber: "BOS-100200320", receiverName: "Jolie Shehata", receiverPhone: "+20 112 678 9012",
    deliveryNotes: null,
  },
  {
    id: "shp_019", bostaOrderId: "7284619368", novaOsNumber: 21, shopifyOrderNumber: "#1021",
    type: "deliver", packageSize: "large", customerName: "Amr Shawky", customerPhone: "+20 115 567 8901",
    customerCity: "Cairo", customerZone: "Heliopolis", customerAddress: "5 Sharia Cleopatra, Apt 2A",
    collectionAmount: "1400.00", collectionMethod: "cod", flexShipFees: "75.00",
    paymentStatus: "pending", status: "delivery_failed", statusCategory: "unsuccessful",
    attempts: 3, maxAttempts: 3, estimatedDelivery: "2026-06-18", maxDelivery: "2026-06-19",
    isPrinted: true, createdAt: "2026-06-15T10:00:00Z", lastUpdate: "2026-06-20T08:00:00Z",
    shippedAt: "2026-06-16T08:00:00Z", deliveredAt: null,
    trackingNumber: "BOS-100200321", receiverName: null, receiverPhone: null,
    deliveryNotes: "3 failed attempts - customer phone unreachable",
  },
  {
    id: "shp_020", bostaOrderId: "7284619369", novaOsNumber: 22, shopifyOrderNumber: "#1022",
    type: "return", packageSize: "small", customerName: "Mona El-Sayed", customerPhone: "+20 100 345 6780",
    customerCity: "Zagazig", customerZone: "El-Zagazig Center", customerAddress: "18 Ahmed Maher St",
    collectionAmount: "0.00", collectionMethod: "no_collection", flexShipFees: "95.00",
    paymentStatus: "not_applicable", status: "rejected_return", statusCategory: "rejected_returns",
    attempts: 2, maxAttempts: 3, estimatedDelivery: "2026-06-22", maxDelivery: "2026-06-23",
    isPrinted: false, createdAt: "2026-06-12T09:00:00Z", lastUpdate: "2026-06-20T10:00:00Z",
    shippedAt: "2026-06-13T07:00:00Z", deliveredAt: null,
    trackingNumber: "BOS-100200322", receiverName: null, receiverPhone: null,
    deliveryNotes: "Return rejected - item damaged in transit",
  },
  {
    id: "shp_021", bostaOrderId: "7284619370", novaOsNumber: 23, shopifyOrderNumber: "#1023",
    type: "deliver", packageSize: "medium", customerName: "Tarek Mansour", customerPhone: "+20 111 456 7891",
    customerCity: "Ismailia", customerZone: "El-Sheikh Zayed", customerAddress: "3 El-Geish St, Floor 2",
    collectionAmount: "890.00", collectionMethod: "cod", flexShipFees: "105.00",
    paymentStatus: "pending", status: "awaiting_action", statusCategory: "awaiting_action",
    attempts: 2, maxAttempts: 3, estimatedDelivery: "2026-06-21", maxDelivery: "2026-06-23",
    isPrinted: true, createdAt: "2026-06-16T11:00:00Z", lastUpdate: "2026-06-20T13:00:00Z",
    shippedAt: "2026-06-17T08:00:00Z", deliveredAt: null,
    trackingNumber: "BOS-100200323", receiverName: null, receiverPhone: null,
    deliveryNotes: "Customer wants to change delivery address",
  },
  {
    id: "shp_022", bostaOrderId: "7284619371", novaOsNumber: 24, shopifyOrderNumber: "#1024",
    type: "deliver", packageSize: "small", customerName: "Sherif Abdel-Nasser", customerPhone: "+20 122 567 8902",
    customerCity: "Cairo", customerZone: "Maadi", customerAddress: "8 Road 9, Maadi Sarayat",
    collectionAmount: "0.00", collectionMethod: "paid_online", flexShipFees: "60.00",
    paymentStatus: "paid", status: "delivered", statusCategory: "successful",
    attempts: 1, maxAttempts: 3, estimatedDelivery: "2026-06-20", maxDelivery: "2026-06-21",
    isPrinted: true, createdAt: "2026-06-18T16:00:00Z", lastUpdate: "2026-06-20T11:00:00Z",
    shippedAt: "2026-06-19T07:30:00Z", deliveredAt: "2026-06-20T11:00:00Z",
    trackingNumber: "BOS-100200324", receiverName: "Sherif Abdel-Nasser", receiverPhone: "+20 122 567 8902",
    deliveryNotes: null,
  },
  {
    id: "shp_023", bostaOrderId: "7284619372", novaOsNumber: 25, shopifyOrderNumber: "#1025",
    type: "deliver", packageSize: "large", customerName: "Aya Mohamed", customerPhone: "+20 101 678 9013",
    customerCity: "Tanta", customerZone: "Tanta Center", customerAddress: "22 El-Bahr St",
    collectionAmount: "2100.00", collectionMethod: "cod", flexShipFees: "110.00",
    paymentStatus: "pending", status: "new", statusCategory: "new",
    attempts: 0, maxAttempts: 3, estimatedDelivery: "2026-06-23", maxDelivery: "2026-06-25",
    isPrinted: false, createdAt: "2026-06-20T14:00:00Z", lastUpdate: "2026-06-20T14:00:00Z",
    shippedAt: null, deliveredAt: null,
    trackingNumber: "BOS-100200325", receiverName: null, receiverPhone: null,
    deliveryNotes: "Handle with care - fragile items",
  },
  {
    id: "shp_024", bostaOrderId: "7284619373", novaOsNumber: 26, shopifyOrderNumber: "#1026",
    type: "deliver", packageSize: "small", customerName: "Walid Ramadan", customerPhone: "+20 115 789 0124",
    customerCity: "Cairo", customerZone: "October City", customerAddress: "15 El-Mehwar St, Compound Palm Hills",
    collectionAmount: "550.00", collectionMethod: "cod", flexShipFees: "70.00",
    paymentStatus: "pending", status: "heading_to_customer", statusCategory: "in_progress",
    attempts: 0, maxAttempts: 3, estimatedDelivery: "2026-06-21", maxDelivery: "2026-06-22",
    isPrinted: true, createdAt: "2026-06-19T11:00:00Z", lastUpdate: "2026-06-21T07:00:00Z",
    shippedAt: "2026-06-20T08:00:00Z", deliveredAt: null,
    trackingNumber: "BOS-100200326", receiverName: null, receiverPhone: null,
    deliveryNotes: null,
  },
  {
    id: "shp_025", bostaOrderId: "7284619374", novaOsNumber: 27, shopifyOrderNumber: "#1027",
    type: "return", packageSize: "medium", customerName: "Nadia Hosni", customerPhone: "+20 100 890 1235",
    customerCity: "Alexandria", customerZone: "Smouha", customerAddress: "33 Victor Emanuel St",
    collectionAmount: "0.00", collectionMethod: "no_collection", flexShipFees: "85.00",
    paymentStatus: "not_applicable", status: "return_on_way", statusCategory: "returns_on_way",
    attempts: 0, maxAttempts: 3, estimatedDelivery: "2026-06-23", maxDelivery: "2026-06-24",
    isPrinted: false, createdAt: "2026-06-19T16:00:00Z", lastUpdate: "2026-06-20T15:00:00Z",
    shippedAt: "2026-06-20T09:00:00Z", deliveredAt: null,
    trackingNumber: "BOS-100200327", receiverName: null, receiverPhone: null,
    deliveryNotes: "Color mismatch - customer returning",
  },
  {
    id: "shp_026", bostaOrderId: "7284619375", novaOsNumber: 28, shopifyOrderNumber: "#1028",
    type: "deliver", packageSize: "small", customerName: "Yasser El-Masry", customerPhone: "+20 111 012 3456",
    customerCity: "Cairo", customerZone: "Shubra", customerAddress: "9 Rod El-Farag St",
    collectionAmount: "750.00", collectionMethod: "cod", flexShipFees: "60.00",
    paymentStatus: "pending", status: "unclear_address", statusCategory: "unclear_address",
    attempts: 1, maxAttempts: 3, estimatedDelivery: "2026-06-22", maxDelivery: "2026-06-24",
    isPrinted: true, createdAt: "2026-06-19T09:00:00Z", lastUpdate: "2026-06-20T12:00:00Z",
    shippedAt: "2026-06-19T14:00:00Z", deliveredAt: null,
    trackingNumber: "BOS-100200328", receiverName: null, receiverPhone: null,
    deliveryNotes: "Building not found at given address",
  },
  {
    id: "shp_027", bostaOrderId: "7284619376", novaOsNumber: 29, shopifyOrderNumber: "#1029",
    type: "deliver", packageSize: "medium", customerName: "Salma Tarek", customerPhone: "+20 122 123 4567",
    customerCity: "Giza", customerZone: "6th of October", customerAddress: "Mall of Arabia, Shop 215",
    collectionAmount: "0.00", collectionMethod: "paid_online", flexShipFees: "70.00",
    paymentStatus: "paid", status: "delivered", statusCategory: "fulfilled",
    attempts: 1, maxAttempts: 3, estimatedDelivery: "2026-06-20", maxDelivery: "2026-06-21",
    isPrinted: true, createdAt: "2026-06-18T08:00:00Z", lastUpdate: "2026-06-20T10:00:00Z",
    shippedAt: "2026-06-19T06:30:00Z", deliveredAt: "2026-06-20T10:00:00Z",
    trackingNumber: "BOS-100200329", receiverName: "Salma Tarek", receiverPhone: "+20 122 123 4567",
    deliveryNotes: null,
  },
  {
    id: "shp_028", bostaOrderId: "7284619377", novaOsNumber: 30, shopifyOrderNumber: "#1030",
    type: "deliver", packageSize: "large", customerName: "Ibrahim Farouk", customerPhone: "+20 101 901 2346",
    customerCity: "Mansoura", customerZone: "El-Mansoura Center", customerAddress: "7 Sharia El-Gomhoreya",
    collectionAmount: "3000.00", collectionMethod: "cod", flexShipFees: "115.00",
    paymentStatus: "pending", status: "new", statusCategory: "new",
    attempts: 0, maxAttempts: 3, estimatedDelivery: "2026-06-24", maxDelivery: "2026-06-26",
    isPrinted: false, createdAt: "2026-06-21T09:00:00Z", lastUpdate: "2026-06-21T09:00:00Z",
    shippedAt: null, deliveredAt: null,
    trackingNumber: "BOS-100200330", receiverName: null, receiverPhone: null,
    deliveryNotes: "Large order - multiple boxes",
  },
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

// ===========================================================================
// Campaign → Product Mapping mock data
// ===========================================================================

export interface MockCampaignMapping {
  id: string;
  campaignId: string;
  campaignName: string;
  productId: string;
  productTitle: string;
}

export const MOCK_CAMPAIGN_MAPPINGS: MockCampaignMapping[] = [
  { id: "map-1", campaignId: "c1", campaignName: "Summer Collection - Conversions", productId: "p1", productTitle: "Classic Cotton T-Shirt" },
  { id: "map-2", campaignId: "c1", campaignName: "Summer Collection - Conversions", productId: "p4", productTitle: "Slim Fit Chinos" },
  { id: "map-3", campaignId: "c2", campaignName: "Ramadan Sale - Traffic", productId: "p3", productTitle: "Leather Crossbody Bag" },
  { id: "map-4", campaignId: "c3", campaignName: "New Arrivals - Reach", productId: "p2", productTitle: "Summer Linen Dress" },
  { id: "map-5", campaignId: "c3", campaignName: "New Arrivals - Reach", productId: "p6", productTitle: "Canvas Sneakers" },
];

// ===========================================================================
// Product-level attributed ad spend (derived from campaign mappings)
// ===========================================================================

export interface ProductAdAttribution {
  productId: string;
  attributedSpend: number;
  ordersWithProduct: number;
}

/**
 * Pre-computed ad attribution per product.
 * Products with campaign mappings get spend split equally among mapped products.
 * c1 (6200 spend) → p1 + p4 → 3100 each
 * c2 (4800 spend) → p3 → 4800
 * c3 (3500 spend) → p2 + p6 → 1750 each
 */
export const MOCK_PRODUCT_AD_ATTRIBUTION: ProductAdAttribution[] = [
  { productId: "p1", attributedSpend: 3100, ordersWithProduct: 342 },
  { productId: "p2", attributedSpend: 1750, ordersWithProduct: 186 },
  { productId: "p3", attributedSpend: 4800, ordersWithProduct: 124 },
  { productId: "p4", attributedSpend: 3100, ordersWithProduct: 98 },
  { productId: "p6", attributedSpend: 1750, ordersWithProduct: 76 },
];

// ===========================================================================
// Sync Monitoring mock data
// ===========================================================================

export interface MockSyncLog {
  id: string;
  source: "shopify" | "bosta" | "meta";
  syncType: "webhook" | "poll" | "backfill";
  status: "completed" | "failed" | "in_progress";
  recordsProcessed: number;
  errorMessage: string | null;
  startedAt: string;
  completedAt: string | null;
  duration: string;
}

function generateSyncLogs(): MockSyncLog[] {
  const now = new Date("2026-06-21T14:35:00Z");
  const logs: MockSyncLog[] = [];
  let id = 1;

  // Shopify webhooks — sporadic throughout the day
  const shopifyWebhookTimes = [
    0, 3, 8, 15, 22, 35, 48, 62, 78, 95, 110, 135, 160, 190, 220, 280, 340, 420, 510, 620, 740, 880, 1020, 1200, 1380,
  ];
  for (const minAgo of shopifyWebhookTimes) {
    const startedAt = new Date(now.getTime() - minAgo * 60_000);
    const isRecent = minAgo < 5;
    logs.push({
      id: `sync-${id++}`,
      source: "shopify",
      syncType: "webhook",
      status: isRecent ? "in_progress" : "completed",
      recordsProcessed: isRecent ? 0 : 1,
      errorMessage: null,
      startedAt: startedAt.toISOString(),
      completedAt: isRecent ? null : new Date(startedAt.getTime() + Math.floor(Math.random() * 200 + 30)).toISOString(),
      duration: isRecent ? "—" : `${(Math.random() * 0.15 + 0.03).toFixed(0)}ms`,
    });
  }

  // Bosta polls — every 15 min
  for (let i = 0; i < 96; i++) {
    const minAgo = i * 15;
    if (minAgo > 1440) break; // 24 hours
    const startedAt = new Date(now.getTime() - minAgo * 60_000);
    const failed = i === 5; // one failure 75 min ago
    logs.push({
      id: `sync-${id++}`,
      source: "bosta",
      syncType: "poll",
      status: failed ? "failed" : "completed",
      recordsProcessed: failed ? 0 : Math.floor(Math.random() * 30 + 5),
      errorMessage: failed ? "Connection timeout after 30s" : null,
      startedAt: startedAt.toISOString(),
      completedAt: new Date(startedAt.getTime() + (failed ? 30000 : Math.floor(Math.random() * 2000 + 800))).toISOString(),
      duration: failed ? "30.0s" : `${(Math.random() * 2.0 + 0.8).toFixed(1)}s`,
    });
  }

  // Meta polls — every 15 min
  for (let i = 0; i < 96; i++) {
    const minAgo = i * 15 + 7; // offset from bosta by 7 min
    if (minAgo > 1440) break;
    const startedAt = new Date(now.getTime() - minAgo * 60_000);
    const failed = i === 3; // one failure ~52 min ago
    const rateLimited = i === 8; // rate limited ~127 min ago
    const isFail = failed || rateLimited;
    logs.push({
      id: `sync-${id++}`,
      source: "meta",
      syncType: "poll",
      status: isFail ? "failed" : "completed",
      recordsProcessed: isFail ? 0 : Math.floor(Math.random() * 15 + 2),
      errorMessage: failed ? "API authentication expired" : rateLimited ? "Rate limit exceeded (429)" : null,
      startedAt: startedAt.toISOString(),
      completedAt: new Date(startedAt.getTime() + (isFail ? 3100 : Math.floor(Math.random() * 3000 + 1200))).toISOString(),
      duration: isFail ? "3.1s" : `${(Math.random() * 2.5 + 1.2).toFixed(1)}s`,
    });
  }

  // Nightly backfills (one per source at ~02:00)
  const backfillTime = new Date("2026-06-21T02:00:00Z");
  logs.push({
    id: `sync-${id++}`,
    source: "shopify",
    syncType: "backfill",
    status: "completed",
    recordsProcessed: 847,
    errorMessage: null,
    startedAt: backfillTime.toISOString(),
    completedAt: new Date(backfillTime.getTime() + 45_000).toISOString(),
    duration: "45.0s",
  });
  logs.push({
    id: `sync-${id++}`,
    source: "bosta",
    syncType: "backfill",
    status: "completed",
    recordsProcessed: 156,
    errorMessage: null,
    startedAt: new Date(backfillTime.getTime() + 60_000).toISOString(),
    completedAt: new Date(backfillTime.getTime() + 82_000).toISOString(),
    duration: "22.0s",
  });
  logs.push({
    id: `sync-${id++}`,
    source: "meta",
    syncType: "backfill",
    status: "completed",
    recordsProcessed: 312,
    errorMessage: null,
    startedAt: new Date(backfillTime.getTime() + 120_000).toISOString(),
    completedAt: new Date(backfillTime.getTime() + 158_000).toISOString(),
    duration: "38.0s",
  });

  // Sort by startedAt desc
  logs.sort((a, b) => new Date(b.startedAt).getTime() - new Date(a.startedAt).getTime());

  return logs;
}

export const MOCK_SYNC_LOGS: MockSyncLog[] = generateSyncLogs();

// ===========================================================================
// Customers mock data
// ===========================================================================

export interface MockCustomer {
  id: string;
  name: string;
  email: string;
  phone: string;
  city: string;
  zone: string;
  address: string;
  totalOrders: number;
  totalSpent: string;
  avgOrderValue: string;
  lastOrderDate: string;
  firstOrderDate: string;
  tags: string[];
  orders: string[];
  returnRate: string;
  preferredPayment: "cod" | "prepaid";
  notes: string;
}

export const mockCustomers: MockCustomer[] = [
  {
    id: "cust_001",
    name: "Ahmed Hassan",
    email: "ahmed.hassan@gmail.com",
    phone: "+20 100 123 4567",
    city: "Cairo",
    zone: "Downtown",
    address: "15 El-Tahrir St, Apt 4B",
    totalOrders: 3,
    totalSpent: "3200.00",
    avgOrderValue: "1066.67",
    lastOrderDate: "2026-06-20T09:15:00Z",
    firstOrderDate: "2026-05-10T14:00:00Z",
    tags: ["Repeat", "High Value"],
    orders: ["ord_001"],
    returnRate: "0.0",
    preferredPayment: "prepaid",
    notes: "Loyal customer, always pays online. Prefers evening delivery.",
  },
  {
    id: "cust_002",
    name: "Sara Ibrahim",
    email: "sara.ibrahim@outlook.com",
    phone: "+20 111 234 5678",
    city: "Alexandria",
    zone: "Miami",
    address: "28 Corniche El-Nil, Floor 3",
    totalOrders: 2,
    totalSpent: "1560.00",
    avgOrderValue: "780.00",
    lastOrderDate: "2026-06-19T14:30:00Z",
    firstOrderDate: "2026-05-22T10:00:00Z",
    tags: ["Repeat"],
    orders: ["ord_002"],
    returnRate: "0.0",
    preferredPayment: "cod",
    notes: "",
  },
  {
    id: "cust_003",
    name: "Mohamed Farid",
    email: "m.farid@yahoo.com",
    phone: "+20 122 345 6789",
    city: "Giza",
    zone: "Mohandessin",
    address: "7 Gameat El-Dowal St",
    totalOrders: 1,
    totalSpent: "1920.00",
    avgOrderValue: "1920.00",
    lastOrderDate: "2026-06-18T11:00:00Z",
    firstOrderDate: "2026-06-18T11:00:00Z",
    tags: ["New", "High Value"],
    orders: ["ord_003"],
    returnRate: "0.0",
    preferredPayment: "cod",
    notes: "",
  },
  {
    id: "cust_004",
    name: "Nour El-Din",
    email: "nour.eldin@gmail.com",
    phone: "+20 100 456 7890",
    city: "Mansoura",
    zone: "El-Mashaya",
    address: "42 El-Horreya Ave, Apt 12",
    totalOrders: 1,
    totalSpent: "650.00",
    avgOrderValue: "650.00",
    lastOrderDate: "2026-06-17T16:45:00Z",
    firstOrderDate: "2026-06-17T16:45:00Z",
    tags: ["New"],
    orders: ["ord_004"],
    returnRate: "0.0",
    preferredPayment: "cod",
    notes: "Prefers afternoon delivery",
  },
  {
    id: "cust_005",
    name: "Yasmine Khalil",
    email: "yasmine.k@gmail.com",
    phone: "+20 112 567 8901",
    city: "Cairo",
    zone: "Nasr City",
    address: "9 Salah Salem St, Villa 3",
    totalOrders: 4,
    totalSpent: "8400.00",
    avgOrderValue: "2100.00",
    lastOrderDate: "2026-06-16T08:20:00Z",
    firstOrderDate: "2026-04-02T11:00:00Z",
    tags: ["VIP", "Repeat", "High Value"],
    orders: ["ord_005"],
    returnRate: "0.0",
    preferredPayment: "prepaid",
    notes: "VIP customer. Always orders premium items. Send thank-you card with orders.",
  },
  {
    id: "cust_006",
    name: "Omar Sayed",
    email: "omar.sayed@hotmail.com",
    phone: "+20 101 678 9012",
    city: "Cairo",
    zone: "Heliopolis",
    address: "33 Port Said St",
    totalOrders: 1,
    totalSpent: "500.00",
    avgOrderValue: "500.00",
    lastOrderDate: "2026-06-15T13:10:00Z",
    firstOrderDate: "2026-06-15T13:10:00Z",
    tags: ["New"],
    orders: ["ord_006"],
    returnRate: "100.0",
    preferredPayment: "prepaid",
    notes: "Cancelled first order. Changed mind.",
  },
  {
    id: "cust_007",
    name: "Fatma Abdel-Aal",
    email: "fatma.aa@gmail.com",
    phone: "+20 115 789 0123",
    city: "Cairo",
    zone: "Maadi",
    address: "18 El-Nasr Road, Block 5",
    totalOrders: 2,
    totalSpent: "3360.00",
    avgOrderValue: "1680.00",
    lastOrderDate: "2026-06-14T10:30:00Z",
    firstOrderDate: "2026-05-01T09:00:00Z",
    tags: ["Repeat", "High Value"],
    orders: ["ord_007"],
    returnRate: "0.0",
    preferredPayment: "cod",
    notes: "",
  },
  {
    id: "cust_008",
    name: "Karim Mostafa",
    email: "karim.m@gmail.com",
    phone: "+20 100 890 1234",
    city: "Cairo",
    zone: "Nasr City",
    address: "55 Abbas El-Akkad St",
    totalOrders: 1,
    totalSpent: "350.00",
    avgOrderValue: "350.00",
    lastOrderDate: "2026-06-13T17:00:00Z",
    firstOrderDate: "2026-06-13T17:00:00Z",
    tags: ["New"],
    orders: ["ord_008"],
    returnRate: "0.0",
    preferredPayment: "cod",
    notes: "",
  },
  {
    id: "cust_009",
    name: "Hana Zaki",
    email: "hana.z@outlook.com",
    phone: "+20 111 901 2345",
    city: "Alexandria",
    zone: "Sidi Gaber",
    address: "12 El-Geish Ave",
    totalOrders: 2,
    totalSpent: "2300.00",
    avgOrderValue: "1150.00",
    lastOrderDate: "2026-06-12T09:45:00Z",
    firstOrderDate: "2026-05-15T16:00:00Z",
    tags: ["Repeat", "High Value"],
    orders: ["ord_009"],
    returnRate: "0.0",
    preferredPayment: "cod",
    notes: "Prefers evening delivery. Second-time buyer.",
  },
  {
    id: "cust_010",
    name: "Tamer Adel",
    email: "tamer.adel@yahoo.com",
    phone: "+20 122 012 3456",
    city: "Giza",
    zone: "Dokki",
    address: "3 El-Batal Ahmed Abdel Aziz St",
    totalOrders: 2,
    totalSpent: "1800.00",
    avgOrderValue: "900.00",
    lastOrderDate: "2026-06-11T12:15:00Z",
    firstOrderDate: "2026-05-20T08:30:00Z",
    tags: ["Repeat"],
    orders: ["ord_010"],
    returnRate: "50.0",
    preferredPayment: "cod",
    notes: "Had a defective item returned. Follow up on satisfaction.",
  },
  {
    id: "cust_011",
    name: "Layla Mahmoud",
    email: "layla.m@gmail.com",
    phone: "+20 100 234 5678",
    city: "Cairo",
    zone: "Abbassia",
    address: "27 Ramses St, Floor 6",
    totalOrders: 3,
    totalSpent: "4050.00",
    avgOrderValue: "1350.00",
    lastOrderDate: "2026-06-10T15:30:00Z",
    firstOrderDate: "2026-04-18T12:00:00Z",
    tags: ["Repeat", "High Value"],
    orders: ["ord_011"],
    returnRate: "0.0",
    preferredPayment: "cod",
    notes: "",
  },
  {
    id: "cust_012",
    name: "Adel Gamal",
    email: "adel.gamal@gmail.com",
    phone: "+20 112 345 6789",
    city: "Tanta",
    zone: "El-Mahalla",
    address: "8 El-Gomhoreya St",
    totalOrders: 1,
    totalSpent: "600.00",
    avgOrderValue: "600.00",
    lastOrderDate: "2026-06-09T08:00:00Z",
    firstOrderDate: "2026-06-09T08:00:00Z",
    tags: ["New"],
    orders: ["ord_012"],
    returnRate: "0.0",
    preferredPayment: "cod",
    notes: "",
  },
  {
    id: "cust_013",
    name: "Dina Roshdy",
    email: "dina.r@yahoo.com",
    phone: "+20 101 456 7890",
    city: "Cairo",
    zone: "Heliopolis",
    address: "60 El-Merghany St",
    totalOrders: 2,
    totalSpent: "3100.00",
    avgOrderValue: "1550.00",
    lastOrderDate: "2026-06-08T11:20:00Z",
    firstOrderDate: "2026-05-05T14:30:00Z",
    tags: ["Repeat", "High Value"],
    orders: ["ord_013"],
    returnRate: "0.0",
    preferredPayment: "cod",
    notes: "Prefers morning delivery. Rescheduled delivery twice.",
  },
  {
    id: "cust_014",
    name: "Amr Shawky",
    email: "amr.shawky@hotmail.com",
    phone: "+20 115 567 8901",
    city: "Cairo",
    zone: "Heliopolis",
    address: "5 Sharia Cleopatra, Apt 2A",
    totalOrders: 2,
    totalSpent: "1850.00",
    avgOrderValue: "925.00",
    lastOrderDate: "2026-06-07T14:50:00Z",
    firstOrderDate: "2026-05-12T10:00:00Z",
    tags: ["Repeat"],
    orders: ["ord_014"],
    returnRate: "50.0",
    preferredPayment: "prepaid",
    notes: "Had a duplicate order cancelled. Phone sometimes unreachable.",
  },
  {
    id: "cust_015",
    name: "Mariam Fathi",
    email: "mariam.fathi@gmail.com",
    phone: "+20 100 678 9012",
    city: "Cairo",
    zone: "Zamalek",
    address: "14 El-Galaa St, Building C",
    totalOrders: 5,
    totalSpent: "11750.00",
    avgOrderValue: "2350.00",
    lastOrderDate: "2026-06-06T10:10:00Z",
    firstOrderDate: "2026-03-15T09:00:00Z",
    tags: ["VIP", "Repeat", "High Value"],
    orders: ["ord_015"],
    returnRate: "0.0",
    preferredPayment: "prepaid",
    notes: "Top spender. Premium customer. Always orders full outfits.",
  },
  {
    id: "cust_016",
    name: "Hassan Ali",
    email: "hassan.ali@gmail.com",
    phone: "+20 111 789 0123",
    city: "Giza",
    zone: "Mohandessin",
    address: "31 Ahmed Orabi St",
    totalOrders: 2,
    totalSpent: "1500.00",
    avgOrderValue: "750.00",
    lastOrderDate: "2026-06-05T18:30:00Z",
    firstOrderDate: "2026-05-08T15:00:00Z",
    tags: ["Repeat"],
    orders: ["ord_016"],
    returnRate: "50.0",
    preferredPayment: "cod",
    notes: "Returned last order - wrong size. Verify size before shipping.",
  },
  {
    id: "cust_017",
    name: "Reem Nabil",
    email: "reem.n@outlook.com",
    phone: "+20 122 890 1234",
    city: "Alexandria",
    zone: "Mansheya",
    address: "22 Fouad St",
    totalOrders: 1,
    totalSpent: "480.00",
    avgOrderValue: "480.00",
    lastOrderDate: "2026-06-04T07:00:00Z",
    firstOrderDate: "2026-06-04T07:00:00Z",
    tags: ["New"],
    orders: ["ord_017"],
    returnRate: "0.0",
    preferredPayment: "cod",
    notes: "",
  },
  {
    id: "cust_018",
    name: "Khaled Youssef",
    email: "khaled.y@gmail.com",
    phone: "+20 100 901 2345",
    city: "Cairo",
    zone: "Heliopolis",
    address: "11 El-Thawra St",
    totalOrders: 1,
    totalSpent: "1200.00",
    avgOrderValue: "1200.00",
    lastOrderDate: "2026-06-03T13:45:00Z",
    firstOrderDate: "2026-06-03T13:45:00Z",
    tags: ["New", "High Value"],
    orders: ["ord_018"],
    returnRate: "0.0",
    preferredPayment: "cod",
    notes: "",
  },
  {
    id: "cust_019",
    name: "Nabila Abdalrahman",
    email: "nabila.a@gmail.com",
    phone: "+20 101 234 5670",
    city: "Aswan",
    zone: "El-Sad",
    address: "5 Corniche El-Nil, Apt 8",
    totalOrders: 4,
    totalSpent: "9400.00",
    avgOrderValue: "2350.00",
    lastOrderDate: "2026-06-18T10:00:00Z",
    firstOrderDate: "2026-03-20T11:00:00Z",
    tags: ["VIP", "Repeat", "High Value"],
    orders: [],
    returnRate: "0.0",
    preferredPayment: "cod",
    notes: "Upper Egypt customer. Ships take longer. Handle with care.",
  },
  {
    id: "cust_020",
    name: "Jolie Shehata",
    email: "jolie.s@outlook.com",
    phone: "+20 112 678 9012",
    city: "Cairo",
    zone: "New Cairo",
    address: "42 Teseen St, Compound Sunrise",
    totalOrders: 3,
    totalSpent: "5250.00",
    avgOrderValue: "1750.00",
    lastOrderDate: "2026-06-17T14:00:00Z",
    firstOrderDate: "2026-04-10T16:00:00Z",
    tags: ["VIP", "Repeat", "High Value"],
    orders: [],
    returnRate: "0.0",
    preferredPayment: "prepaid",
    notes: "Prefers weekend delivery. Always leaves a 5-star review.",
  },
];

// ===========================================================================
// Returns & Exchange mock data
// ===========================================================================

export interface MockReturn {
  id: string;
  novaOsNumber: number;
  shopifyOrderNumber: string;
  bostaTrackingNumber: string;
  returnTrackingNumber: string | null;
  customerName: string;
  customerPhone: string;
  customerCity: string;
  type: "return" | "exchange" | "refund";
  reason: string;
  status: "requested" | "return_on_way" | "received" | "inspected" | "approved" | "rejected" | "refunded" | "exchanged";
  items: { title: string; sku: string; quantity: number; price: string }[];
  refundAmount: string | null;
  exchangeOrderId: string | null;
  requestedAt: string;
  receivedAt: string | null;
  resolvedAt: string | null;
  notes: string;
  images: string[];
}

export const mockReturns: MockReturn[] = [
  {
    id: "ret_001",
    novaOsNumber: 16,
    shopifyOrderNumber: "1016",
    bostaTrackingNumber: "BOS-100200316",
    returnTrackingNumber: "BOS-RET-001",
    customerName: "Hassan Ali",
    customerPhone: "+20 111 789 0123",
    customerCity: "Giza",
    type: "return",
    reason: "Wrong size",
    status: "refunded",
    items: [
      { title: "Slim Fit Chinos", sku: "SFC-NVY-30", quantity: 1, price: "450.00" },
      { title: "Classic Cotton T-Shirt", sku: "CCT-WHT-S", quantity: 1, price: "250.00" },
    ],
    refundAmount: "750.00",
    exchangeOrderId: null,
    requestedAt: "2026-06-08T09:00:00Z",
    receivedAt: "2026-06-10T11:00:00Z",
    resolvedAt: "2026-06-12T11:00:00Z",
    notes: "Customer refused delivery. Wrong size ordered. Full refund issued.",
    images: ["/placeholder-return-1.jpg"],
  },
  {
    id: "ret_002",
    novaOsNumber: 10,
    shopifyOrderNumber: "1010",
    bostaTrackingNumber: "BOS-100200310",
    returnTrackingNumber: "BOS-RET-002",
    customerName: "Tamer Adel",
    customerPhone: "+20 122 012 3456",
    customerCity: "Giza",
    type: "refund",
    reason: "Defective",
    status: "refunded",
    items: [
      { title: "Classic Cotton T-Shirt", sku: "CCT-WHT-L", quantity: 1, price: "250.00" },
    ],
    refundAmount: "250.00",
    exchangeOrderId: null,
    requestedAt: "2026-06-14T08:00:00Z",
    receivedAt: "2026-06-14T15:00:00Z",
    resolvedAt: "2026-06-15T10:00:00Z",
    notes: "Thread unraveling on collar. Partial refund for defective item only.",
    images: ["/placeholder-return-2a.jpg", "/placeholder-return-2b.jpg"],
  },
  {
    id: "ret_003",
    novaOsNumber: 6,
    shopifyOrderNumber: "1006",
    bostaTrackingNumber: "BOS-100200306",
    returnTrackingNumber: null,
    customerName: "Omar Sayed",
    customerPhone: "+20 101 678 9012",
    customerCity: "Cairo",
    type: "refund",
    reason: "Changed mind",
    status: "refunded",
    items: [
      { title: "Classic Cotton T-Shirt", sku: "CCT-NVY-XL", quantity: 2, price: "500.00" },
    ],
    refundAmount: "500.00",
    exchangeOrderId: null,
    requestedAt: "2026-06-15T18:00:00Z",
    receivedAt: null,
    resolvedAt: "2026-06-16T09:00:00Z",
    notes: "Customer changed mind before shipment. Cancelled and refunded.",
    images: [],
  },
  {
    id: "ret_004",
    novaOsNumber: 14,
    shopifyOrderNumber: "1014",
    bostaTrackingNumber: "BOS-100200314",
    returnTrackingNumber: null,
    customerName: "Amr Shawky",
    customerPhone: "+20 115 567 8901",
    customerCity: "Cairo",
    type: "refund",
    reason: "Wrong item",
    status: "refunded",
    items: [
      { title: "Floral Maxi Skirt", sku: "FMS-YEL-M", quantity: 1, price: "350.00" },
    ],
    refundAmount: "450.00",
    exchangeOrderId: null,
    requestedAt: "2026-06-07T16:00:00Z",
    receivedAt: null,
    resolvedAt: "2026-06-08T08:00:00Z",
    notes: "Duplicate order. Refunded immediately.",
    images: [],
  },
  {
    id: "ret_005",
    novaOsNumber: 5,
    shopifyOrderNumber: "1005",
    bostaTrackingNumber: "BOS-100200305",
    returnTrackingNumber: "BOS-RET-005",
    customerName: "Yasmine Khalil",
    customerPhone: "+20 112 567 8901",
    customerCity: "Cairo",
    type: "exchange",
    reason: "Wrong size",
    status: "exchanged",
    items: [
      { title: "Embroidered Kaftan", sku: "EK-WHT-L", quantity: 1, price: "750.00" },
    ],
    refundAmount: null,
    exchangeOrderId: "ord_005",
    requestedAt: "2026-06-19T10:00:00Z",
    receivedAt: "2026-06-20T09:00:00Z",
    resolvedAt: "2026-06-20T14:00:00Z",
    notes: "Exchanged for size M. New order shipped same day.",
    images: [],
  },
  {
    id: "ret_006",
    novaOsNumber: 9,
    shopifyOrderNumber: "1009",
    bostaTrackingNumber: "BOS-100200309",
    returnTrackingNumber: "BOS-RET-006",
    customerName: "Hana Zaki",
    customerPhone: "+20 111 901 2345",
    customerCity: "Alexandria",
    type: "return",
    reason: "Not as described",
    status: "inspected",
    items: [
      { title: "Embroidered Kaftan", sku: "EK-BLU-M", quantity: 1, price: "700.00" },
    ],
    refundAmount: null,
    exchangeOrderId: null,
    requestedAt: "2026-06-16T11:00:00Z",
    receivedAt: "2026-06-19T14:00:00Z",
    resolvedAt: null,
    notes: "Customer says color is different from website photo. Under inspection.",
    images: ["/placeholder-return-6.jpg"],
  },
  {
    id: "ret_007",
    novaOsNumber: 11,
    shopifyOrderNumber: "1011",
    bostaTrackingNumber: "BOS-100200311",
    returnTrackingNumber: "BOS-RET-007",
    customerName: "Layla Mahmoud",
    customerPhone: "+20 100 234 5678",
    customerCity: "Cairo",
    type: "exchange",
    reason: "Wrong size",
    status: "approved",
    items: [
      { title: "Denim Jacket", sku: "DJ-IND-M", quantity: 1, price: "950.00" },
    ],
    refundAmount: null,
    exchangeOrderId: null,
    requestedAt: "2026-06-14T09:00:00Z",
    receivedAt: "2026-06-17T11:00:00Z",
    resolvedAt: null,
    notes: "Wants size L instead of M. Approved, awaiting new shipment.",
    images: [],
  },
  {
    id: "ret_008",
    novaOsNumber: 13,
    shopifyOrderNumber: "1013",
    bostaTrackingNumber: "BOS-100200313",
    returnTrackingNumber: null,
    customerName: "Dina Roshdy",
    customerPhone: "+20 101 456 7890",
    customerCity: "Cairo",
    type: "return",
    reason: "Changed mind",
    status: "requested",
    items: [
      { title: "Silk Scarf", sku: "SS-RED-OS", quantity: 1, price: "200.00" },
    ],
    refundAmount: null,
    exchangeOrderId: null,
    requestedAt: "2026-06-20T08:00:00Z",
    receivedAt: null,
    resolvedAt: null,
    notes: "Customer wants to return scarf only. Pending pickup scheduling.",
    images: [],
  },
  {
    id: "ret_009",
    novaOsNumber: 7,
    shopifyOrderNumber: "1007",
    bostaTrackingNumber: "BOS-100200307",
    returnTrackingNumber: "BOS-RET-009",
    customerName: "Fatma Abdel-Aal",
    customerPhone: "+20 115 789 0123",
    customerCity: "Cairo",
    type: "return",
    reason: "Defective",
    status: "return_on_way",
    items: [
      { title: "Straw Beach Tote", sku: "SBT-NAT-OS", quantity: 1, price: "230.00" },
    ],
    refundAmount: null,
    exchangeOrderId: null,
    requestedAt: "2026-06-18T14:00:00Z",
    receivedAt: null,
    resolvedAt: null,
    notes: "Strap broke on first use. Return pickup scheduled.",
    images: ["/placeholder-return-9.jpg"],
  },
  {
    id: "ret_010",
    novaOsNumber: 15,
    shopifyOrderNumber: "1015",
    bostaTrackingNumber: "BOS-100200315",
    returnTrackingNumber: "BOS-RET-010",
    customerName: "Mariam Fathi",
    customerPhone: "+20 100 678 9012",
    customerCity: "Cairo",
    type: "exchange",
    reason: "Wrong size",
    status: "exchanged",
    items: [
      { title: "Summer Linen Dress", sku: "SLD-WHT-M", quantity: 1, price: "550.00" },
    ],
    refundAmount: null,
    exchangeOrderId: "ord_015",
    requestedAt: "2026-06-10T10:00:00Z",
    receivedAt: "2026-06-12T09:00:00Z",
    resolvedAt: "2026-06-13T15:00:00Z",
    notes: "Exchanged for size S. Premium customer - expedited exchange.",
    images: [],
  },
  {
    id: "ret_011",
    novaOsNumber: 3,
    shopifyOrderNumber: "1003",
    bostaTrackingNumber: "BOS-100200303",
    returnTrackingNumber: "BOS-RET-011",
    customerName: "Mohamed Farid",
    customerPhone: "+20 122 345 6789",
    customerCity: "Giza",
    type: "return",
    reason: "Not as described",
    status: "rejected",
    items: [
      { title: "Canvas Sneakers", sku: "CS-WHT-43", quantity: 1, price: "600.00" },
    ],
    refundAmount: null,
    exchangeOrderId: null,
    requestedAt: "2026-06-19T16:00:00Z",
    receivedAt: "2026-06-20T10:00:00Z",
    resolvedAt: "2026-06-21T09:00:00Z",
    notes: "Return rejected - item shows signs of wear. Not eligible for return.",
    images: ["/placeholder-return-11a.jpg", "/placeholder-return-11b.jpg"],
  },
  {
    id: "ret_012",
    novaOsNumber: 8,
    shopifyOrderNumber: "1008",
    bostaTrackingNumber: "BOS-100200308",
    returnTrackingNumber: "BOS-RET-012",
    customerName: "Karim Mostafa",
    customerPhone: "+20 100 890 1234",
    customerCity: "Cairo",
    type: "return",
    reason: "Defective",
    status: "received",
    items: [
      { title: "Classic Cotton T-Shirt", sku: "CCT-GRY-S", quantity: 1, price: "250.00" },
    ],
    refundAmount: null,
    exchangeOrderId: null,
    requestedAt: "2026-06-17T10:00:00Z",
    receivedAt: "2026-06-20T11:00:00Z",
    resolvedAt: null,
    notes: "Received at warehouse. Awaiting quality inspection.",
    images: ["/placeholder-return-12.jpg"],
  },
  {
    id: "ret_013",
    novaOsNumber: 1,
    shopifyOrderNumber: "1001",
    bostaTrackingNumber: "BOS-100200301",
    returnTrackingNumber: "BOS-RET-013",
    customerName: "Ahmed Hassan",
    customerPhone: "+20 100 123 4567",
    customerCity: "Cairo",
    type: "exchange",
    reason: "Wrong size",
    status: "return_on_way",
    items: [
      { title: "Slim Fit Chinos", sku: "SFC-BLK-32", quantity: 1, price: "450.00" },
    ],
    refundAmount: null,
    exchangeOrderId: null,
    requestedAt: "2026-06-21T08:00:00Z",
    receivedAt: null,
    resolvedAt: null,
    notes: "Wants size 34 instead of 32. Return pickup confirmed.",
    images: [],
  },
];

// ===========================================================================
// Home Dashboard mock data
// ===========================================================================

export const homeDashboardData = {
  todayKpis: [
    { title: "Today's Revenue", value: "EGP 18,450", change: 12.0, trend: "up" as const },
    { title: "Today's Orders", value: "42", change: 8.0, trend: "up" as const },
    { title: "Pending Shipments", value: "15", change: -5.0, trend: "down" as const },
    { title: "COD to Collect", value: "EGP 12,800", change: 3.2, trend: "up" as const },
  ],
  monthKpis: [
    { title: "Monthly Revenue", value: "EGP 127,450", change: 12.3, trend: "up" as const },
    { title: "Monthly Orders", value: "1,247", change: 8.7, trend: "up" as const },
    { title: "Net Profit", value: "EGP 34,200 (26.8%)", change: 15.1, trend: "up" as const },
    { title: "Return Rate", value: "1.8%", change: -0.4, trend: "down" as const },
  ],
  recentOrders: [
    { id: "NOS-0001", customer: "Ahmed Hassan", amount: "EGP 1,450", status: "delivered" },
    { id: "NOS-0002", customer: "Sara Ibrahim", amount: "EGP 780", status: "pending" },
    { id: "NOS-0003", customer: "Mohamed Farid", amount: "EGP 1,920", status: "in_transit" },
    { id: "NOS-0004", customer: "Nour El-Din", amount: "EGP 650", status: "in_transit" },
    { id: "NOS-0005", customer: "Yasmine Khalil", amount: "EGP 2,100", status: "delivered" },
  ],
  shippingPipeline: [
    { label: "New", count: 12, color: "#9ca3af" },
    { label: "In Progress", count: 45, color: "#3b82f6" },
    { label: "Out for Delivery", count: 18, color: "#f59e0b" },
    { label: "Delivered Today", count: 23, color: "#22c55e" },
    { label: "Returns", count: 3, color: "#ef4444" },
  ],
  revenueTrend: days7.map((d, i) => ({
    date: d.label,
    revenue: [15200, 18400, 17800, 21300, 19600, 16900, 18450][i],
  })),
  systemStatus: [
    { name: "Shopify", status: "connected" as const, detail: "47 events today" },
    { name: "Bosta", status: "connected" as const, detail: "23 shipments synced" },
    { name: "Meta Ads", status: "connected" as const, detail: "Last sync 5m ago" },
  ],
};
