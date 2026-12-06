import { NextResponse, after } from "next/server";
import { validateCsrfToken } from "@/lib/csrf";
import { prisma } from "@/lib/prisma";
import { cookies } from "next/headers";
import { logActivity, checkLowStock } from "@/lib/activity";
import { sendAdminOrderStatusUpdate, sendCustomerOrderStatusUpdate, resolveCustomerEmail, buildOrderEmailData } from "@/lib/email";
import { isCashfreeConfigured, cashfreeRequest } from "@/lib/cashfree";

export const runtime = "nodejs";

export async function POST(req: Request) {
  try {
    const cookieStore = await cookies();
    const userId = cookieStore.get("userId")?.value;

    if (!userId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    const csrfToken = req.headers.get("x-csrf-token");
    if (!(await validateCsrfToken(csrfToken))) {
      return NextResponse.json({ error: "Invalid CSRF token" }, { status: 403 });
    }

    const { orderId } = await req.json();
    if (!orderId) {
      return NextResponse.json({ error: "Missing orderId" }, { status: 400 });
    }

    const order = await prisma.order.findUnique({
      where: { id: orderId },
      include: {
        orderitem: { include: { product: true } },
        user: { select: { id: true, name: true, email: true } },
      },
    });

    if (!order) {
      return NextResponse.json({ error: "Order not found" }, { status: 404 });
    }

    if (order.userId !== userId) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    if (order.status !== "PENDING") {
      return NextResponse.json(
        { error: "Only pending orders can be cancelled" },
        { status: 400 },
      );
    }

    // For online payments, attempt refund FIRST — if it fails, don't cancel the order
    let cashfreeRefundId: string | null = null;

    if (order.cashfreeOrderId && order.paymentType !== "COD") {
      try {
        const refundId = `refund_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
        const cfRefund = await cashfreeRequest(`/orders/${encodeURIComponent(order.cashfreeOrderId)}/refunds`, {
          method: "POST",
          body: JSON.stringify({
            refund_amount: order.totalAmount,
            refund_id: refundId,
          }),
        });
        cashfreeRefundId = cfRefund?.cf_refund_id ? String(cfRefund.cf_refund_id) : refundId;
      } catch (refundError: any) {
        console.error("Refund failed:", refundError);
        return NextResponse.json(
          { error: "Refund failed. Please contact support." },
          { status: 500 },
        );
      }
    }

    // DB transaction: update order status + restore stock + create refund record
    const updatedOrder = await prisma.$transaction(async (tx) => {
      const updated = await tx.order.update({
        where: { id: orderId },
        data: { status: "CANCELLED" },
        include: {
          orderitem: { include: { product: true } },
          user: { select: { id: true, name: true, email: true } },
          refund: true,
        },
      });

      for (const item of order.orderitem) {
        await tx.product.update({
          where: { id: item.productId },
          data: { stock: { increment: item.quantity } },
        });
      }

      if (cashfreeRefundId) {
        await tx.refund.create({
          data: {
            orderId: order.id,
            amount: order.totalAmount,
            cashfreeRefundId,
            status: "PROCESSED",
          },
        });
      }

      return updated;
    });

    // Check low stock for each restored product
    for (const item of order.orderitem) {
      await checkLowStock(item.productId);
    }

    // Log activity
    await logActivity(userId, "ORDER_CANCELLED", "order", orderId);

    const customerEmail = resolveCustomerEmail(order.email, order.user?.email);
    if (customerEmail) {
      after(async () => {
        try {
          await sendCustomerOrderStatusUpdate(
            customerEmail,
            buildOrderEmailData({ ...updatedOrder, status: "CANCELLED" }),
          );
        } catch (e) {
          console.error("Cancellation email error:", e);
        }
      });
    }

    // Owners hear about customer cancellations too.
    after(async () => {
      try {
        await sendAdminOrderStatusUpdate(
          buildOrderEmailData({ ...updatedOrder, status: "CANCELLED" }),
          order.status,
          { name: order.user?.name ?? null, email: order.user?.email ?? order.email },
        );
      } catch (e) {
        console.error("Admin cancellation email error:", e);
      }
    });

    return NextResponse.json(updatedOrder);
  } catch (error: any) {
    return NextResponse.json(
      { error: error?.message || "Failed to cancel order" },
      { status: 500 },
    );
  }
}
