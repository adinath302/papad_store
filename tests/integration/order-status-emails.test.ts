// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";

// Route-level checks for the status-change emails: every admin transition has
// to notify the customer *and* the owners, and a no-op transition must stay
// quiet. Prisma/cookies are stubbed so this runs without a database.
const h = vi.hoisted(() => ({
  mails: [] as string[],
  pending: [] as Promise<unknown>[],
  state: { previousStatus: "PENDING" as string, newStatus: "CONFIRMED" as string },
}));

vi.mock("next/server", () => ({
  NextResponse: {
    json: (body: unknown, init?: { status?: number }) =>
      new Response(JSON.stringify(body), {
        status: init?.status ?? 200,
        headers: { "content-type": "application/json" },
      }),
  },
  after: (callback: () => unknown) => {
    h.pending.push(Promise.resolve().then(callback));
  },
}));

vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: (name: string) =>
      name === "userId" ? { value: "admin-1" } : undefined,
  }),
}));

vi.mock("@/lib/csrf", () => ({
  validateCsrfToken: async () => true,
}));

vi.mock("@/lib/activity", () => ({
  logActivity: async () => {},
  checkLowStock: async () => {},
}));

vi.mock("@/lib/email", () => ({
  sendCustomerOrderStatusUpdate: async () => {
    h.mails.push("customer");
  },
  sendAdminOrderStatusUpdate: async () => {
    h.mails.push("admin");
  },
  sendAdminOrderNotification: async () => {
    h.mails.push("admin-new-order");
  },
  sendCustomerOrderConfirmation: async () => {
    h.mails.push("customer-confirmation");
  },
  sendCustomerShippingNotification: async () => {
    h.mails.push("shipping");
  },
  buildOrderEmailData: (order: Record<string, unknown>) => ({
    orderId: order.id,
    fullName: order.fullName,
    email: order.email,
    status: order.status,
    totalAmount: order.totalAmount,
    items: [],
  }),
  resolveCustomerEmail: (orderEmail?: string | null, userEmail?: string | null) =>
    orderEmail || userEmail || null,
}));

vi.mock("@/lib/prisma", () => {
  const buildOrder = (status: string) => ({
    id: "order-1",
    userId: "user-1",
    status,
    fullName: "E2E Buyer",
    email: "buyer@example.com",
    phone: "9876543210",
    address1: "12 Test Lane",
    address2: null,
    city: "Pune",
    state: "Maharashtra",
    pincode: "411001",
    totalAmount: 549,
    paymentType: "COD",
    courierName: null,
    trackingId: null,
    orderitem: [],
    user: { id: "user-1", name: "E2E Buyer", email: "buyer@example.com" },
  });

  const tx = {
    order: {
      findUnique: async () => buildOrder(h.state.previousStatus),
      update: async () => buildOrder(h.state.newStatus),
    },
    product: { update: async () => ({}) },
  };

  return {
    prisma: {
      user: {
        findUnique: async () => ({
          id: "admin-1",
          email: "owner@example.com",
          role: "ADMIN",
          permissions: {
            orders: { view: true, update_status: true, add_tracking: true },
          },
        }),
      },
      order: {
        findUnique: async () => buildOrder(h.state.previousStatus),
        update: async () => buildOrder(h.state.newStatus),
        findMany: async () => [buildOrder(h.state.newStatus)],
      },
      orderitem: { findMany: async () => [] },
      product: { update: async () => ({}) },
      $transaction: async (callback: (client: typeof tx) => unknown) =>
        callback(tx),
    },
  };
});

async function flushAfterCallbacks() {
  await Promise.all(h.pending);
  h.pending.length = 0;
}

beforeEach(() => {
  h.mails.length = 0;
  h.pending.length = 0;
  h.state.previousStatus = "PENDING";
  h.state.newStatus = "CONFIRMED";
});

describe("order status emails", () => {
  it("notifies the customer and the admins when an admin changes the status", async () => {
    const { PATCH } = await import("@/app/api/orders/route");

    const res = await PATCH(
      new Request("http://localhost/api/orders", {
        method: "PATCH",
        headers: { "x-csrf-token": "test-token" },
        body: JSON.stringify({ id: "order-1", status: "CONFIRMED" }),
      }),
    );

    await flushAfterCallbacks();

    expect(res.status).toBe(200);
    expect(h.mails).toContain("customer");
    expect(h.mails).toContain("admin");
  });

  it("stays quiet when the status did not actually change", async () => {
    h.state.previousStatus = "CONFIRMED";
    const { PATCH } = await import("@/app/api/orders/route");

    const res = await PATCH(
      new Request("http://localhost/api/orders", {
        method: "PATCH",
        headers: { "x-csrf-token": "test-token" },
        body: JSON.stringify({ id: "order-1", status: "CONFIRMED" }),
      }),
    );

    await flushAfterCallbacks();

    expect(res.status).toBe(200);
    expect(h.mails).toEqual([]);
  });

  it("emails both parties for a bulk status change", async () => {
    const { PATCH } = await import("@/app/api/orders/bulk-status/route");

    const res = await PATCH(
      new Request("http://localhost/api/orders/bulk-status", {
        method: "PATCH",
        headers: { "x-csrf-token": "test-token" },
        body: JSON.stringify({ orderIds: ["order-1"], status: "CONFIRMED" }),
      }),
    );

    await flushAfterCallbacks();

    expect(res.status).toBe(200);
    expect(h.mails).toContain("customer");
    expect(h.mails).toContain("admin");
  });

  it("does not email anyone when a bulk change is a no-op", async () => {
    h.state.previousStatus = "CONFIRMED";
    const { PATCH } = await import("@/app/api/orders/bulk-status/route");

    const res = await PATCH(
      new Request("http://localhost/api/orders/bulk-status", {
        method: "PATCH",
        headers: { "x-csrf-token": "test-token" },
        body: JSON.stringify({ orderIds: ["order-1"], status: "CONFIRMED" }),
      }),
    );

    await flushAfterCallbacks();

    expect(res.status).toBe(200);
    expect(h.mails).toEqual([]);
  });
});
