import { NextResponse, after } from "next/server";
import { prisma } from "@/lib/prisma";
import crypto from "crypto";
import { sendAdminOrderStatusUpdate, sendCustomerOrderStatusUpdate, resolveCustomerEmail, buildOrderEmailData } from "@/lib/email";

export const runtime = "nodejs";

export async function POST(req: Request) {
  try {
    const text = await req.text();
    const signature = req.headers.get("x-razorpay-signature") || "";

    const secret = process.env.RAZORPAY_WEBHOOK_SECRET;

    if (!secret) {
      console.error("RAZORPAY_WEBHOOK_SECRET is not configured");
      return NextResponse.json(
        { error: "Webhook secret not configured" },
        { status: 500 },
      );
    }

    const expectedSignature = crypto
      .createHmac("sha256", secret)
      .update(text)
      .digest("hex");

    if (expectedSignature !== signature) {
      return NextResponse.json(
        { error: "Invalid signature" },
        { status: 400 },
      );
    }

    const event = JSON.parse(text);

    // Handle payment captured event
    if (event.event === "payment.captured") {
      const payment = event.payload.payment.entity;
      const razorpayOrderId = payment.order_id;
      const razorpayPaymentId = payment.id;

      const order = await prisma.order.findFirst({
        where: { razorpayOrderId },
        include: {
          orderitem: { include: { product: true } },
          user: { select: { email: true } },
        },
      });
      if (order) {
        const updated = await prisma.order.update({
          where: { id: order.id },
          data: {
            razorpayPaymentId,
            status: "CONFIRMED",
          },
          include: {
            orderitem: { include: { product: true } },
            user: { select: { email: true } },
          },
        });
        // A webhook-driven status change is still a status change: the owners
        // are copied exactly like an admin-panel change.
        if (order.status !== "CONFIRMED") {
          after(async () => {
            try {
              await sendAdminOrderStatusUpdate(
                buildOrderEmailData(updated),
                order.status,
                { email: "razorpay-webhook" },
              );
            } catch (e) {
              console.error("Webhook admin status email error:", e);
            }
          });
        }
        const customerEmail = resolveCustomerEmail(updated.email, updated.user?.email);
        if (customerEmail && order.status !== "CONFIRMED") {
          after(async () => {
            try {
              await sendCustomerOrderStatusUpdate(
                customerEmail,
                buildOrderEmailData(updated),
              );
            } catch (e) {
              console.error("Webhook status email error:", e);
            }
          });
        }
      }

      console.log(
        `Order ${razorpayOrderId} confirmed via payment ${razorpayPaymentId}`,
      );
    }

    // Handle payment failed event
    if (event.event === "payment.failed") {
      const payment = event.payload.payment.entity;
      const razorpayOrderId = payment.order_id;

      const failedOrder = await prisma.order.findFirst({
        where: { razorpayOrderId },
        include: {
          orderitem: { include: { product: true } },
          user: { select: { email: true } },
        },
      });

      if (failedOrder) {
        if (failedOrder.status === "CANCELLED") {
          return NextResponse.json({ status: "ok" });
        }
        const cancelled = await prisma.$transaction(async (tx) => {
          const updated = await tx.order.update({
            where: { id: failedOrder.id },
            data: { status: "CANCELLED" },
            include: {
              orderitem: { include: { product: true } },
              user: { select: { email: true } },
            },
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
              await sendAdminOrderStatusUpdate(
                buildOrderEmailData(cancelled),
                failedOrder.status,
                { email: "razorpay-webhook" },
              );
            } catch (e) {
              console.error("Webhook admin cancel email error:", e);
            }
          });
        }
        const customerEmail = resolveCustomerEmail(cancelled.email, cancelled.user?.email);
        if (customerEmail && failedOrder.status !== "CANCELLED") {
          after(async () => {
            try {
              await sendCustomerOrderStatusUpdate(
                customerEmail,
                buildOrderEmailData(cancelled),
              );
            } catch (e) {
              console.error("Webhook cancel email error:", e);
            }
          });
        }
      }

      console.log(
        `Order ${razorpayOrderId} cancelled due to payment failure`,
      );
    }

    return NextResponse.json({ received: true });
  } catch (error: any) {
    console.error("WEBHOOK ERROR:", error);
    return NextResponse.json(
      { error: error?.message || "Webhook processing failed" },
      { status: 500 },
    );
  }
}
