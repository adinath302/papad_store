import { NextResponse, after } from "next/server";
import { validateCsrfToken } from "@/lib/csrf";
import { prisma } from "@/lib/prisma";
import { logActivity, checkLowStock } from "@/lib/activity";
import { cookies } from "next/headers";
import { sendAdminOrderStatusUpdate, sendCustomerOrderStatusUpdate, resolveCustomerEmail, buildOrderEmailData } from "@/lib/email";
import { getTrackingUrl } from "@/lib/tracking";

export const runtime = "nodejs";

const VALID_STATUSES = ["PENDING", "CONFIRMED", "SHIPPED", "DELIVERED", "CANCELLED"];

async function getCurrentUser() {
  const cookieStore = await cookies();
  const userId = cookieStore.get("userId")?.value;
  if (!userId) return null;
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, email: true, role: true },
  });
  return user;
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

    const { orderIds, status } = await req.json();
    if (!Array.isArray(orderIds) || orderIds.length === 0) {
      return NextResponse.json({ error: "orderIds must be a non-empty array" }, { status: 400 });
    }
    if (!VALID_STATUSES.includes(status)) {
      return NextResponse.json({ error: `Invalid status. Must be one of: ${VALID_STATUSES.join(", ")}` }, { status: 400 });
    }

    // Only orders whose status actually changes get an email, so re-running a
    // bulk action does not spam customers and owners with duplicate mails.
    const changed: { id: string; previousStatus: string }[] = [];

    await prisma.$transaction(async (tx) => {
      for (const orderId of orderIds) {
        const prevOrder = await tx.order.findUnique({
          where: { id: orderId },
          include: { orderitem: true },
        });
        if (!prevOrder || prevOrder.status === status) continue;

        await tx.order.update({
          where: { id: orderId },
          data: { status },
        });

        if (status === "CANCELLED" && prevOrder.status !== "CANCELLED") {
          for (const item of prevOrder.orderitem) {
            await tx.product.update({
              where: { id: item.productId },
              data: { stock: { increment: item.quantity } },
            });
          }
        }

        changed.push({ id: orderId, previousStatus: prevOrder.status });
      }
    });

    for (const orderId of orderIds) {
      if (!changed.some((change) => change.id === orderId)) continue;
      await logActivity(currentUser.id, "UPDATE_STATUS", "order", orderId, `Status changed to ${status}`);
    }

    const updatedOrders = changed.length
      ? await prisma.order.findMany({
          where: { id: { in: changed.map((change) => change.id) } },
          include: {
            orderitem: { include: { product: true } },
            user: { select: { email: true } },
          },
        })
      : [];

    const previousStatusById = new Map(changed.map((change) => [change.id, change.previousStatus]));

    if (updatedOrders.length > 0) {
      after(async () => {
        const tasks: Promise<unknown>[] = [];
        for (const order of updatedOrders) {
          const emailData = {
            ...buildOrderEmailData(order),
            trackingUrl: getTrackingUrl(order.courierName, order.trackingId),
          };
          const customerEmail = resolveCustomerEmail(order.email, order.user?.email);

          if (customerEmail) {
            tasks.push(
              sendCustomerOrderStatusUpdate(customerEmail, emailData).catch((e) =>
                console.error("Bulk status email error:", e),
              ),
            );
          }
          tasks.push(
            sendAdminOrderStatusUpdate(
              emailData,
              previousStatusById.get(order.id) ?? null,
              currentUser,
            ).catch((e) => console.error("Bulk admin status email error:", e)),
          );
        }
        await Promise.allSettled(tasks);
      });
    }

    // Check low stock for affected products
    const affectedProducts = await prisma.orderitem.findMany({
      where: { orderId: { in: orderIds } },
      select: { productId: true },
      distinct: ["productId"],
    });
    for (const { productId } of affectedProducts) {
      await checkLowStock(productId);
    }

    return NextResponse.json({ count: orderIds.length, changed: changed.length });
  } catch (error: any) {
    return NextResponse.json(
      { error: error?.message || "Failed to update orders" },
      { status: 500 },
    );
  }
}
