export type BostaZone =
  | "cairo_giza"
  | "alex_behira"
  | "delta_canal"
  | "near_upper"
  | "far_upper_matrouh"
  | "north_coast"
  | "sinai_new_valley";

export type BostaShipmentType = "deliver" | "exchange" | "return" | "cash_collection" | "return_to_origin";

export interface BostaRateEntry {
  deliver: number;
  exchange: number;
  return: number;
  cash_collection: number;
  return_to_origin: number;
}

export const BOSTA_RATES: Record<BostaZone, BostaRateEntry> = {
  cairo_giza: {
    deliver: 62.7,
    exchange: 79.8,
    return: 74.1,
    cash_collection: 57,
    return_to_origin: 34.2,
  },
  alex_behira: {
    deliver: 67.3,
    exchange: 84.4,
    return: 74.1,
    cash_collection: 57,
    return_to_origin: 38.8,
  },
  delta_canal: {
    deliver: 75.2,
    exchange: 92.3,
    return: 74.1,
    cash_collection: 57,
    return_to_origin: 46.7,
  },
  near_upper: {
    deliver: 90.1,
    exchange: 107.2,
    return: 74.1,
    cash_collection: 57,
    return_to_origin: 61.6,
  },
  far_upper_matrouh: {
    deliver: 102.6,
    exchange: 119.7,
    return: 74.1,
    cash_collection: 57,
    return_to_origin: 74.1,
  },
  north_coast: {
    deliver: 107.2,
    exchange: 124.3,
    return: 74.1,
    cash_collection: 57,
    return_to_origin: 78.7,
  },
  sinai_new_valley: {
    deliver: 127.7,
    exchange: 144.8,
    return: 74.1,
    cash_collection: 57,
    return_to_origin: 99.2,
  },
};

const CITY_ZONE_MAP: Record<string, BostaZone> = {
  Cairo: "cairo_giza",
  Giza: "cairo_giza",

  Alexandria: "alex_behira",
  Behira: "alex_behira",

  Dakahlia: "delta_canal",
  "El Kalioubia": "delta_canal",
  Gharbia: "delta_canal",
  "Kafr Alsheikh": "delta_canal",
  Monufia: "delta_canal",
  Sharqia: "delta_canal",
  Damietta: "delta_canal",
  Ismailia: "delta_canal",
  "Port Said": "delta_canal",
  Suez: "delta_canal",

  Fayoum: "near_upper",
  "Bani Suif": "near_upper",
  Menya: "near_upper",
  Assuit: "near_upper",
  Sohag: "near_upper",

  Qena: "far_upper_matrouh",
  Luxor: "far_upper_matrouh",
  Aswan: "far_upper_matrouh",
  "Red Sea": "far_upper_matrouh",
  Matrouh: "far_upper_matrouh",

  "North Coast": "north_coast",

  "North Sinai": "sinai_new_valley",
  "South Sinai": "sinai_new_valley",
  "New Valley": "sinai_new_valley",
};

export function getCityZone(city: string | null | undefined): BostaZone | null {
  if (!city) return null;
  return CITY_ZONE_MAP[city] ?? null;
}

export function getShippingCost(
  city: string | null | undefined,
  shipmentType: string | null | undefined,
): number {
  const zone = getCityZone(city);
  if (!zone) return 0;

  const rates = BOSTA_RATES[zone];
  const typeMap: Record<string, BostaShipmentType> = {
    send: "deliver",
    return_to_origin: "return_to_origin",
    customer_return_pickup: "return",
    exchange: "exchange",
  };
  const rateKey = typeMap[shipmentType ?? "send"] ?? "deliver";
  return rates[rateKey];
}

export function getZoneLabel(zone: BostaZone): string {
  const labels: Record<BostaZone, string> = {
    cairo_giza: "Cairo & Giza",
    alex_behira: "Alexandria & Behira",
    delta_canal: "Delta & Canal",
    near_upper: "Near Upper Egypt",
    far_upper_matrouh: "Far Upper & Matrouh",
    north_coast: "North Coast",
    sinai_new_valley: "Sinai & New Valley",
  };
  return labels[zone];
}
