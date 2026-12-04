import { NextResponse, after } from "next/server";
import { validateCsrfToken } from "@/lib/csrf";
import { prisma } from "@/lib/prisma";
import { can, isOwner } from "@/lib/permissions";
import { cookies } from "next/headers";
import { sendAdminOrderStatusUpdate, sendCustomerShippingNotification, sendCustomerOrderStatusUpdate, resolveCustomerEmail, buildOrderEmailData } from "@/lib/email";
import { getTrackingUrl } from "@/lib/tracking";
import { calculateSpeedPostRate, estimateZone } from "@/lib/indiapost";

export const runtime = "nodejs";

async function getCurrentUser() {
  const cookieStore = await cookies();
  const userId = cookieStore.get("userId")?.value;
  if (!userId) return null;
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, email: true, role: true, permissions: true },
  });
  return user;
}

export async function GET(req: Request) {
  try {
    const currentUser = await getCurrentUser();
    if (!currentUser || currentUser.role !== "ADMIN") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    if (!isOwner(currentUser.email) && !can(currentUser.permissions, "orders", "view")) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const { searchParams } = new URL(req.url);
    const page = Math.max(1, parseInt(searchParams.get("page") || "1"));
    const limit = Math.min(100, Math.max(1, parseInt(searchParams.get("limit") || "20")));
    const search = searchParams.get("search") || "";
    const status = searchParams.get("status") || "";

    const where: any = {};
    if (search) {
      where.OR = [
        { fullName: { contains: search } },
        { phone: { contains: search } },
      ];
    }
    if (status) where.status = status;

    const [orders, totalCount] = await Promise.all([
      prisma.order.findMany({
        where,
        include: {
          orderitem: {
            include: { product: true },
          },
          user: {
            select: { id: true, name: true, email: true },
          },
          refund: true,
        },
        orderBy: { createdAt: "desc" },
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.order.count({ where }),
    ]);

    const ordersWithActualCost = orders.map((order) => {
      const totalWeight = order.orderitem.reduce((sum, item) => {
        return sum + (item.product.weight || 200) * item.quantity;
      }, 0);
      const zone = estimateZone(order.state);
      const actualRate = calculateSpeedPostRate(totalWeight || 500, zone);
      return {
        ...order,
        actualShippingCost: actualRate,
        totalWeight,
      };
    });

    return NextResponse.json({
      orders: ordersWithActualCost,
      totalCount,
      page,
      totalPages: Math.ceil(totalCount / limit),
    });
  } catch (error: any) {
    console.error("ORDERS GET ERROR:", error);
    return NextResponse.json(
      { error: "Failed to fetch orders" },
      { status: 500 },
    );
  }
}

export async function PATCH(req: Request) {
  try {
    const csrfToken = req.headers.get("x-csrf-token");
    if (!(await validateCsrfToken(csrfToken))) {
      return NextResponse.json({ error: "Invalid CSRF token" }, { status: 403 });
    }

    const currentUser = await getCurrentUser();
    if (!currentUser || currentUser.role !== "ADMIN") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id, status, courierName, trackingId } = await req.json();
    if (!id) {
      return NextResponse.json(
        { error: "Missing id" },
        { status: 400 },
      );
    }

    const VALID_STATUSES = ["PENDING", "CONFIRMED", "SHIPPED", "DELIVERED", "CANCELLED"];
    if (status && !VALID_STATUSES.includes(status)) {
      return NextResponse.json({ error: "Invalid status" }, { status: 400 });
    }

    if (status && !isOwner(currentUser.email) && !can(currentUser.permissions, "orders", "update_status")) {
      return NextResponse.json({ error: "Forbidden: cannot update order status" }, { status: 403 });
    }

    if ((courierName !== undefined || trackingId !== undefined) && !isOwner(currentUser.email) && !can(currentUser.permissions, "orders", "add_tracking")) {
      return NextResponse.json({ error: "Forbidden: cannot add tracking info" }, { status: 403 });
    }

    const data: any = {};
    if (status) data.status = status;
    if (courierName !== undefined) data.courierName = courierName;
    if (trackingId !== undefined) data.trackingId = trackingId;

    const prevOrder = await prisma.order.findUnique({
      where: { id },
      include: { orderitem: true },
    });

    const order = await prisma.$transaction(async (tx) => {
      const updated = await tx.order.update({
        where: { id },
        data,
        include: {
          orderitem: { include: { product: true } },
          user: { select: { id: true, name: true, email: true } },
        },
      });

      // Restore stock when cancelling
      if (status === "CANCELLED" && prevOrder && prevOrder.status !== "CANCELLED") {
        for (const item of prevOrder.orderitem) {
          await tx.product.update({
            where: { id: item.productId },
            data: { stock: { increment: item.quantity } },
          });
        }
      }

      return updated;
    });

    const customerEmail = resolveCustomerEmail(order.email, order.user?.email);
    const statusChanged = !!status && !!prevOrder && prevOrder.status !== status;
    const trackingChanged =
      data.trackingId !== undefined || data.courierName !== undefined;
    const hasTracking = !!order.trackingId && order.trackingId !== "PENDING";
    // When the status email already carries the courier/tracking block, don't
    // also send a separate shipping email.
    const sendShippingEmail =
      trackingChanged && hasTracking && !(statusChanged && order.status === "SHIPPED");

    if (customerEmail && (statusChanged || sendShippingEmail)) {
      after(async () => {
        if (statusChanged) {
          try {
            await sendCustomerOrderStatusUpdate(customerEmail, {
              ...buildOrderEmailData(order),
              trackingUrl: getTrackingUrl(order.courierName, order.trackingId),
            });
          } catch (e) {
            console.error("Status email error:", e);
          }
        }
        if (sendShippingEmail) {
          try {
            await sendCustomerShippingNotification(customerEmail, {
              orderId: order.id,
              fullName: order.fullName,
              courierName: order.courierName || "",
              trackingId: order.trackingId || "",
              trackingUrl: getTrackingUrl(order.courierName, order.trackingId),
              items: order.orderitem.map((oi) => ({
                name: oi.product.name,
                quantity: oi.quantity,
              })),
            });
          } catch (e) {
            console.error("Shipping email error:", e);
          }
        }
      });
    }

    // The shop owners are copied on every status change as well as the
    // customer, so nobody has to poll the admin panel to notice a transition.
    if (statusChanged) {
      after(async () => {
        try {
          await sendAdminOrderStatusUpdate(
            {
              ...buildOrderEmailData(order),
              trackingUrl: getTrackingUrl(order.courierName, order.trackingId),
            },
            prevOrder?.status ?? null,
            currentUser,
          );
        } catch (e) {
          console.error("Admin status email error:", e);
        }
      });
    }

    return NextResponse.json(order);
  } catch (error: any) {
    console.error("ORDERS PATCH ERROR:", error);
    return NextResponse.json(
      { error: "Failed to update order" },
      { status: 500 },
    );
  }
}
