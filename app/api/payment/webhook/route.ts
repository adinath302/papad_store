import { NextResponse, after } from "next/server";
import { prisma } from "@/lib/prisma";
import crypto from "crypto";
import { sendAdminOrderStatusUpdate, sendCustomerOrderStatusUpdate, resolveCustomerEmail, buildOrderEmailData } from "@/lib/email";
import { getCashfreeSecretKey } from "@/lib/cashfree";

export const runtime = "nodejs";

export async function POST(req: Request) {
  try {
    const rawBody = await req.text();
    const signature = req.headers.get("x-webhook-signature") || "";
    const timestamp = req.headers.get("x-webhook-timestamp") || "";

    const secret = getCashfreeSecretKey();
    if (!secret) {
      console.error("CASHFREE_SECRET_KEY is not configured");
      return NextResponse.json({ error: "Webhook secret not configured" }, { status: 500 });
    }

    const expected = crypto
      .createHmac("sha256", secret)
      .update(timestamp + rawBody)
      .digest("base64");

    if (expected !== signature) {
      return NextResponse.json({ error: "Invalid signature" }, { status: 400 });
    }

    const event = JSON.parse(rawBody);
    const type = event?.type || event?.event_type;

    // Payment success
    if (type === "PAYMENT_SUCCESS_WEBHOOK" || type === "PAYMENT_SUCCESS") {
      const data = event?.data || event;
      const order = data?.order || {};
      const payment = data?.payment || {};
      const cashfreeOrderId = order?.order_id;
      const cashfreePaymentId = payment?.cf_payment_id || payment?.payment_id;

      const dbOrder = await prisma.order.findFirst({
        where: { cashfreeOrderId },
        include: { orderitem: { include: { product: true } }, user: { select: { email: true } } },
      });
      if (dbOrder) {
        const updated = await prisma.order.update({
          where: { id: dbOrder.id },
          data: {
            cashfreePaymentId: cashfreePaymentId ? String(cashfreePaymentId) : dbOrder.cashfreePaymentId,
            status: "CONFIRMED",
          },
          include: { orderitem: { include: { product: true } }, user: { select: { email: true } } },
        });
        if (dbOrder.status !== "CONFIRMED") {
          after(async () => {
            try {
              await sendAdminOrderStatusUpdate(buildOrderEmailData(updated), dbOrder.status, { email: "cashfree-webhook" });
            } catch (e) {
              console.error("Webhook admin status email error:", e);
            }
          });
        }
        const customerEmail = resolveCustomerEmail(updated.email, updated.user?.email);
        if (customerEmail && dbOrder.status !== "CONFIRMED") {
          after(async () => {
            try {
              await sendCustomerOrderStatusUpdate(customerEmail, buildOrderEmailData(updated));
            } catch (e) {
              console.error("Webhook status email error:", e);
            }
          });
        }
      }
      console.log(`Order ${cashfreeOrderId} confirmed via payment ${cashfreePaymentId}`);
    }

    // Payment failed
    if (type === "PAYMENT_FAILED_WEBHOOK" || type === "PAYMENT_FAILED") {
      const data = event?.data || event;
      const order = data?.order || {};
      const cashfreeOrderId = order?.order_id;

      const failedOrder = await prisma.order.findFirst({
        where: { cashfreeOrderId },
        include: { orderitem: { include: { product: true } }, user: { select: { id: true, name: true, email: true } } },
      });

      if (failedOrder) {
        if (failedOrder.status === "CANCELLED") {
          return NextResponse.json({ status: "ok" });
        }
        const cancelled = await prisma.$transaction(async (tx) => {
          const updated = await tx.order.update({
            where: { id: failedOrder.id },
            data: { status: "CANCELLED" },
            include: { orderitem: { include: { product: true } }, user: { select: { id: true, name: true, email: true } } },
          });
          for (const item of failedOrder.orderitem) {
            await tx.product.update({
              where: { id: item.productId },
              data: { stock: { increment: item.quantity } },
            });
          }
          return updated;
        });

        if (failedOrder.status !== "CANCELLED") {
          after(async () => {
            try {
              await sendAdminOrderStatusUpdate(buildOrderEmailData(cancelled), failedOrder.status, { email: "cashfree-webhook" });
            } catch (e) {
              console.error("Webhook admin cancel email error:", e);
            }
          });
        }
        const customerEmail = resolveCustomerEmail(cancelled.email, cancelled.user?.email);
        if (customerEmail && failedOrder.status !== "CANCELLED") {
          after(async () => {
            try {
              await sendCustomerOrderStatusUpdate(customerEmail, buildOrderEmailData(cancelled));
            } catch (e) {
              console.error("Webhook cancel email error:", e);
            }
          });
        }
        console.log(`Order ${cashfreeOrderId} cancelled due to payment failure`);
      }
    }

    return NextResponse.json({ received: true });
  } catch (error: any) {
    console.error("WEBHOOK ERROR:", error);
    return NextResponse.json({ error: error?.message || "Webhook processing failed" }, { status: 500 });
  }
}
