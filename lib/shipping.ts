import { calculateSpeedPostRate } from "@/lib/indiapost";

export const FREE_SHIPPING_MIN = 599;

export const SHIPPING_FEES: Record<string, number> = {
  Maharashtra: 50,
};

export const DEFAULT_SHIPPING_FEE = 100;

export const STORE_PINCODE = (process.env.STORE_PINCODE || "413709").trim();

export type ShippingZone = "local" | "metro" | "same_state" | "rest_of_india";

export const SHIPPING_ETA: Record<ShippingZone, string> = {
  local: "1-2 days",
  metro: "2-3 days",
  same_state: "2-4 days",
  rest_of_india: "3-6 days",
};

export const SHIPPING_SERVICE = "India Post Speed Post";

// Metro pincode prefixes. Longer prefixes are checked first.
const METRO_PREFIXES = [
  "4006", // Thane
  "400", // Mumbai
  "110", // Delhi
  "700", // Kolkata
  "600", // Chennai
  "560", // Bengaluru
  "500", // Hyderabad
  "380", // Ahmedabad
  "411", // Pune
  "395", // Surat
  "302", // Jaipur
  "226", // Lucknow
  "208", // Kanpur
  "440", // Nagpur
  "452", // Indore
  "462", // Bhopal
  "530", // Visakhapatnam
  "390", // Vadodara
  "422", // Nashik
];

/**
 * Work out the Speed Post zone from the delivery pincode alone.
 * No network call, so the price is the same on the client and the server.
 */
export function shippingZoneForPincode(pincode: string): ShippingZone {
  const pin = String(pincode || "").trim();
  if (!/^\d{6}$/.test(pin)) return "rest_of_india";

  if (STORE_PINCODE.length >= 3 && pin.startsWith(STORE_PINCODE.slice(0, 3))) {
    return "local";
  }
  if (METRO_PREFIXES.some((prefix) => pin.startsWith(prefix))) {
    return "metro";
  }

  const value = Number(pin);
  // Maharashtra covers 400000-449999. Goa (403xxx) is a different state.
  if (value >= 400000 && value <= 449999 && !pin.startsWith("403")) {
    return "same_state";
  }
  return "rest_of_india";
}

export function shippingWeightForItem(
  product: { weight?: number | null },
  variant: { weight?: number | null } | null | undefined,
  quantity: number,
): number {
  const weight = variant?.weight ?? product.weight ?? 500;
  return Math.max(0, weight) * Math.max(0, quantity);
}

export function calculateShippingFee(
  subtotal: number,
  state?: string | null,
  opts?: { pincode?: string | null; totalWeight?: number | null },
): number {
  if (subtotal >= FREE_SHIPPING_MIN) return 0;

  const pincode = String(opts?.pincode || "").trim();
  if (/^\d{6}$/.test(pincode)) {
    const zone = shippingZoneForPincode(pincode);
    const weight = Math.max(1, Math.round(Number(opts?.totalWeight) || 500));
    return calculateSpeedPostRate(weight, zone);
  }

  if (state && SHIPPING_FEES[state] !== undefined) return SHIPPING_FEES[state];
  return DEFAULT_SHIPPING_FEE;
}
