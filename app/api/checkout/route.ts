import { after } from "next/server";
import { validateCsrfToken } from "@/lib/csrf";
import { prisma } from "@/lib/prisma";
import { cookies } from "next/headers";
import { isCashfreeConfigured, cashfreeRequest } from "@/lib/cashfree";
import { sendAdminOrderNotification, sendCustomerOrderConfirmation, resolveCustomerEmail, buildOrderEmailData } from "@/lib/email";
import { calculateShippingFee, shippingWeightForItem } from "@/lib/shipping";

export const runtime = "nodejs";

export async function POST(req: Request) {
  const cookieStore = await cookies();
  const userId = cookieStore.get("userId")?.value;

  try {
    const csrfToken = req.headers.get("x-csrf-token");
    if (!(await validateCsrfToken(csrfToken))) {
      return Response.json({ error: "Invalid CSRF token" }, { status: 403 });
    }

    const body = await req.json();
    const {
      fullName,
      email: checkoutEmail,
      phone,
      address1,
      address2,
      city,
      state,
      pincode,
      paymentType,
      cashfreeOrderId,
      cashfreePaymentId,
      items: clientItems,
      shippingMethod,
      couponCode,
    } = body;

    if (paymentType && !["COD", "Cashfree"].includes(paymentType)) {
      return Response.json({ error: "Invalid payment method" }, { status: 400 });
    }

    const email =
      typeof checkoutEmail === "string" ? checkoutEmail.trim().toLowerCase() : "";

    if (
      !fullName ||
      !email ||
      !phone ||
      !address1 ||
      !city ||
      !state ||
      !pincode
    ) {
      return Response.json(
        { error: "Missing required shipping fields" },
        { status: 400 },
      );
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return Response.json({ error: "Invalid email address" }, { status: 400 });
    }

    if (paymentType === "Cashfree") {
      if (!isCashfreeConfigured()) {
        return Response.json(
          { error: "Online payments are not configured" },
          { status: 501 },
        );
      }
      if (!cashfreeOrderId) {
        return Response.json(
          { error: "Missing payment verification details" },
          { status: 400 },
        );
      }

      // Verify the payment server-side with Cashfree.
      let cfOrder: any;
      try {
        cfOrder = await cashfreeRequest(`/orders/${encodeURIComponent(cashfreeOrderId)}`);
      } catch (e: any) {
        return Response.json(
          { error: e?.message || "Payment verification failed" },
          { status: 400 },
        );
      }

      if (cfOrder?.order_status !== "PAID") {
        return Response.json(
          { error: "Payment not completed" },
          { status: 400 },
        );
      }

      // Fetch the successful payment id for record-keeping.
      let paymentId = cashfreePaymentId || null;
      try {
        const payments = await cashfreeRequest<any[]>(`/orders/${encodeURIComponent(cashfreeOrderId)}/payments`);
        const success = Array.isArray(payments)
          ? payments.find((p: any) => p.payment_status === "SUCCESS")
          : null;
        if (success?.cf_payment_id) paymentId = String(success.cf_payment_id);
      } catch {
        // Non-fatal; keep provided id.
      }

      const duplicate = await prisma.order.findFirst({
        where: { cashfreePaymentId: paymentId || undefined },
        select: { id: true },
      });
      if (duplicate && paymentId) {
        return Response.json(
          { error: "This payment has already been used" },
          { status: 400 },
        );
      }
      // stash for later use
      (body as any).__cashfreePaymentId = paymentId;
    }

    if (!clientItems || !Array.isArray(clientItems) || clientItems.length === 0) {
      return Response.json({ error: "Cart is empty" }, { status: 400 });
    }

    // Validate pincode and phone format
    if (!/^\d{6}$/.test(pincode)) {
      return Response.json({ error: "Invalid pincode format" }, { status: 400 });
    }
    if (!/^(\+91|0)?[6-9]\d{9}$/.test(phone.replace(/\s/g, ""))) {
      return Response.json({ error: "Invalid phone number format" }, { status: 400 });
    }

    // Batch fetch all products at once instead of N+1 queries
    const productIds = clientItems.map((ci: any) => ci.productId);
    const products = await prisma.product.findMany({
      where: { id: { in: productIds } },
      include: { productvariant: true },
    });
    const productMap = new Map(products.map((p) => [p.id, p]));

    const cartItems: any[] = [];
    for (const ci of clientItems) {
      const quantity = Number(ci.quantity);
      if (!Number.isInteger(quantity) || quantity < 1) {
        return Response.json({ error: "Invalid item quantity" }, { status: 400 });
      }
      const product = productMap.get(ci.productId);
      if (!product) {
        return Response.json(
          { error: `Product not found: ${ci.productId}` },
          { status: 400 },
        );
      }
      if (ci.variantId) {
        const variant = product.productvariant.find(
          (v) => v.id === ci.variantId,
        );
        if (!variant) {
          return Response.json(
            { error: "Variant not found" },
            { status: 400 },
          );
        }
      }
      const variant = ci.variantId
        ? product.productvariant.find((v: any) => v.id === ci.variantId)
        : product.productvariant[0] ?? null;

      cartItems.push({
        productId: ci.productId,
        variantId: ci.variantId || null,
        quantity,
        unitPrice: variant ? variant.price : 0,
        weight: shippingWeightForItem(product, variant, quantity),
        product,
      });
    }

    const subtotal = cartItems.reduce((sum: number, item: any) => {
      return sum + item.unitPrice * item.quantity;
    }, 0);

    const totalWeight = cartItems.reduce(
      (sum: number, item: any) => sum + item.weight,
      0,
    );
    const shippingCost = calculateShippingFee(subtotal, state, {
      pincode,
      totalWeight,
    });
    let totalAmount = subtotal + shippingCost;
    let discount = 0;

    if (couponCode) {
      const coupon = await prisma.coupon.findUnique({
        where: { code: couponCode.toUpperCase() },
      });

      if (coupon && coupon.isActive && (!coupon.expiresAt || new Date(coupon.expiresAt) > new Date())) {
        if (!coupon.usageLimit || coupon.usedCount < coupon.usageLimit) {
          if (!coupon.minCartValue || subtotal >= coupon.minCartValue) {
            if (coupon.type === "PERCENTAGE") {
              discount = Math.round((subtotal * coupon.value) / 100);
              if (coupon.maxDiscount && discount > coupon.maxDiscount) {
                discount = coupon.maxDiscount;
              }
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

    if (paymentType === "Cashfree") {
      // Amount already verified via cfOrder.order_amount during verification above.
      // Re-fetch to be safe and confirm amount matches.
      try {
        const cfOrder = await cashfreeRequest(`/orders/${encodeURIComponent(cashfreeOrderId)}`);
        if (Number(cfOrder?.order_amount) !== totalAmount) {
          return Response.json(
            { error: "Paid amount does not match order total" },
            { status: 400 },
          );
        }
      } catch {
        return Response.json(
          { error: "Paid amount does not match order total" },
          { status: 400 },
        );
      }
    }

    const order = await prisma.$transaction(async (tx) => {
      // Check stock inside transaction to prevent race conditions
      for (const item of cartItems) {
        if (item.product.stock != null) {
          const current = await tx.product.findUnique({
            where: { id: item.productId },
            select: { stock: true, name: true },
          });
          if (!current || current.stock == null) continue;
          if (current.stock < item.quantity) {
            throw new Error(`Insufficient stock for ${current.name}`);
          }
        }
      }

      const created = await tx.order.create({
        data: {
          userId: userId || null,
          paymentType: paymentType || "COD",
          shippingCost,
          shippingMethod: shippingMethod || null,
          totalAmount,
          status: paymentType === "Cashfree" ? "CONFIRMED" : "PENDING",
          fullName,
          email,
          phone,
          address1,
          address2: address2 || null,
          city,
          state,
          pincode,
          cashfreeOrderId: cashfreeOrderId || null,
          cashfreePaymentId: (body as any).__cashfreePaymentId || cashfreePaymentId || null,
        },
      });

      await tx.orderitem.createMany({
        data: cartItems.map((item: any) => ({
          orderId: created.id,
          productId: item.productId,
          variantId: item.variantId,
          quantity: item.quantity,
          price: item.unitPrice,
        })),
      });

      // Decrement stock inside transaction
      for (const item of cartItems) {
        if (item.product.stock != null) {
          await tx.product.update({
            where: { id: item.productId },
            data: { stock: { decrement: item.quantity } },
          });
        }
      }

      if (couponCode && discount > 0) {
        await tx.coupon.updateMany({
          where: { code: couponCode.toUpperCase() },
          data: { usedCount: { increment: 1 } },
        });
      }

      if (userId) {
        await tx.cartitem.deleteMany({ where: { userId } });
      }

      return created;
    });

    const updatedOrder = await prisma.order.findUnique({
      where: { id: order.id },
      include: {
        orderitem: { include: { product: { include: { productvariant: true } } } },
        user: { select: { id: true, name: true, email: true } },
      },
    });

    if (!updatedOrder) {
      return Response.json(order);
    }

    const emailData = buildOrderEmailData(updatedOrder);
    const customerEmail = resolveCustomerEmail(updatedOrder.email, updatedOrder.user?.email);

    // Run after the response is sent. `after` extends the serverless
    // invocation lifetime (via waitUntil), so emails actually deliver on
    // Vercel instead of being killed when the response returns.
    after(async () => {
      const tasks: Promise<unknown>[] = [
        sendAdminOrderNotification(emailData).catch((e) =>
          console.error("Admin email error:", e),
        ),
      ];
      if (customerEmail) {
        tasks.push(
          sendCustomerOrderConfirmation(customerEmail, emailData).catch((e) =>
            console.error("Customer email error:", e),
          ),
        );
      }
      await Promise.allSettled(tasks);
    });

    return Response.json(updatedOrder);
  } catch (error: any) {
    console.error("CHECKOUT ERROR:", error);
    const message = String(error?.message || "");
    if (message.includes("Insufficient stock")) {
      return Response.json({ error: message }, { status: 409 });
    }
    return Response.json(
      { error: "Checkout failed. Please try again." },
      { status: 500 },
    );
  }
}
