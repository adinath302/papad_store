import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { checkPincode } from "@/lib/indiapost";
import { validateCsrfToken } from "@/lib/csrf";
import {
  FREE_SHIPPING_MIN,
  SHIPPING_ETA,
  SHIPPING_SERVICE,
  calculateShippingFee,
  shippingWeightForItem,
  shippingZoneForPincode,
} from "@/lib/shipping";

export const runtime = "nodejs";

export async function POST(req: Request) {
  try {
    const csrfToken = req.headers.get("x-csrf-token");
    if (!(await validateCsrfToken(csrfToken))) {
      return NextResponse.json({ error: "Invalid CSRF token" }, { status: 403 });
    }

    const { pincode, state, items } = await req.json();

    if (!/^\d{6}$/.test(String(pincode || ""))) {
      return NextResponse.json({ error: "Invalid pincode" }, { status: 400 });
    }
    if (!items || !Array.isArray(items) || items.length === 0) {
      return NextResponse.json({ error: "Missing items" }, { status: 400 });
    }

    let totalWeight = 0;
    let subtotal = 0;

    const productIds = [...new Set(items.map((gi: any) => gi.productId))];
    const products = await prisma.product.findMany({
      where: { id: { in: productIds } },
      include: { productvariant: true },
    });
    const productMap = new Map(products.map((p) => [p.id, p]));

    for (const gi of items) {
      const product = productMap.get(gi.productId);
      if (!product) continue;

      const quantity = Math.max(1, Number(gi.quantity) || 1);
      const variant = gi.variantId
        ? product.productvariant.find((v) => v.id === gi.variantId)
        : product.productvariant[0];

      if (gi.variantId && !variant) continue;

      subtotal += (variant?.price ?? 0) * quantity;
      totalWeight += shippingWeightForItem(product, variant, quantity);
    }

    if (subtotal <= 0) {
      return NextResponse.json({ error: "Items not found" }, { status: 400 });
    }

    // City and state are for display only. The price comes from the pincode
    // zone, so a slow or failed lookup never changes the amount.
    const pincodeInfo: { valid: boolean; city?: string; state?: string } =
      await checkPincode(String(pincode)).catch(() => ({ valid: false }));

    const zone = shippingZoneForPincode(String(pincode));
    const shippingCost = calculateShippingFee(subtotal, state, {
      pincode,
      totalWeight,
    });

    return NextResponse.json({
      pincode: String(pincode),
      subtotal,
      totalWeight,
      shippingCost,
      freeShipping: subtotal >= FREE_SHIPPING_MIN,
      zone,
      eta: SHIPPING_ETA[zone],
      service: SHIPPING_SERVICE,
      city: pincodeInfo?.valid ? pincodeInfo.city ?? null : null,
      state: pincodeInfo?.valid ? pincodeInfo.state ?? null : null,
    });
  } catch (error: any) {
    console.error("SHIPPING RATES ERROR:", error);
    return NextResponse.json(
      { error: error?.message || "Failed to fetch shipping rates" },
      { status: 500 },
    );
  }
}
