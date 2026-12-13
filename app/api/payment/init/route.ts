import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { validateCsrfToken } from "@/lib/csrf";
import {
  isCashfreeConfigured,
  getCashfreeAppId,
  getCashfreeMode,
  cashfreeRequest,
} from "@/lib/cashfree";
import { prisma } from "@/lib/prisma";
import { calculateShippingFee, shippingWeightForItem } from "@/lib/shipping";

export const runtime = "nodejs";

export async function POST(req: Request) {
  const csrfToken = req.headers.get("x-csrf-token");
  if (!(await validateCsrfToken(csrfToken))) {
    return NextResponse.json({ error: "Invalid CSRF token" }, { status: 403 });
  }

  const cookieStore = await cookies();
  const userId = cookieStore.get("userId")?.value;

  if (!isCashfreeConfigured()) {
    return NextResponse.json(
      {
        error:
          "Online payments are not configured. Set CASHFREE_APP_ID and CASHFREE_SECRET_KEY in .env",
      },
      { status: 501 },
    );
  }

  try {
    const body = await req.json();
    const { state, pincode, items: clientItems, couponCode, fullName, email, phone } =
      body;

    if (!clientItems || !Array.isArray(clientItems) || clientItems.length === 0) {
      return NextResponse.json({ error: "Cart is empty" }, { status: 400 });
    }

    const productIds = clientItems.map((ci: any) => ci.productId);
    const products = await prisma.product.findMany({
      where: { id: { in: productIds } },
      include: { productvariant: true },
    });
    const productMap = new Map(products.map((p) => [p.id, p]));

    let subtotal = 0;
    let totalWeight = 0;
    for (const ci of clientItems) {
      const quantity = Number(ci.quantity);
      if (!Number.isInteger(quantity) || quantity < 1) {
        return NextResponse.json({ error: "Invalid item quantity" }, { status: 400 });
      }
      const product = productMap.get(ci.productId);
      if (!product) {
        return NextResponse.json(
          { error: `Product not found: ${ci.productId}` },
          { status: 400 },
        );
      }
      let price = 0;
      let variant = null;
      if (ci.variantId) {
        variant = product.productvariant.find((v) => v.id === ci.variantId);
        if (!variant) {
          return NextResponse.json(
            { error: `Variant not found for ${product.name}` },
            { status: 400 },
          );
        }
        price = variant.price;
      } else {
        variant = product.productvariant[0] ?? null;
        price = variant ? variant.price : 0;
      }
      subtotal += price * quantity;
      totalWeight += shippingWeightForItem(product, variant, quantity);
    }

    const shippingCost = calculateShippingFee(subtotal, state, {
      pincode,
      totalWeight,
    });
    let totalAmount = subtotal + shippingCost;

    if (couponCode) {
      const coupon = await prisma.coupon.findUnique({
        where: { code: couponCode.toUpperCase() },
      });

      if (coupon && coupon.isActive && (!coupon.expiresAt || new Date(coupon.expiresAt) > new Date())) {
        if (!coupon.usageLimit || coupon.usedCount < coupon.usageLimit) {
          if (!coupon.minCartValue || subtotal >= coupon.minCartValue) {
            let discount = 0;
            if (coupon.type === "PERCENTAGE") {
              discount = Math.round((subtotal * coupon.value) / 100);
              if (coupon.maxDiscount && discount > coupon.maxDiscount) discount = coupon.maxDiscount;
            } else if (coupon.type === "FIXED") {
              discount = coupon.value;
            } else if (coupon.type === "FREE_SHIPPING") {
              discount = shippingCost;
            }
            totalAmount = Math.max(0, subtotal + shippingCost - discount);
          }
        }
      }
    }

    const orderId = `order_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    const customerPhone = String(phone || "").replace(/\s/g, "").replace(/^\+91/, "").replace(/^0/, "");
    const customerEmail = String(email || "").trim() || "customer@example.com";
    const customerName = String(fullName || "").trim() || "Customer";

    const cfOrder = await cashfreeRequest<any>("/orders", {
      method: "POST",
      body: JSON.stringify({
        order_id: orderId,
        order_amount: totalAmount,
        order_currency: "INR",
        customer_details: {
          customer_id: userId || `guest_${Date.now()}`,
          customer_name: customerName,
          customer_email: customerEmail,
          customer_phone: customerPhone || "9999999999",
        },
        order_meta: {
          return_url: `${process.env.NEXT_PUBLIC_BASE_URL || ""}/order-confirmation?order_id={order_id}`,
        },
      }),
    });

    return NextResponse.json({
      cashfreeOrderId: cfOrder.order_id || orderId,
      paymentSessionId: cfOrder.payment_session_id,
      amount: Math.round(totalAmount * 100),
      currency: "INR",
      appId: getCashfreeAppId(),
      mode: getCashfreeMode(),
      shippingCost,
    });
  } catch (error: any) {
    console.error("CASHFREE INIT ERROR:", error);
    return NextResponse.json(
      { error: error?.message || "Failed to initiate payment" },
      { status: 500 },
    );
  }
}
