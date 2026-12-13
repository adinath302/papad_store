// @vitest-environment node
import crypto from "node:crypto";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { calculateShippingFee } from "@/lib/shipping";

const h = vi.hoisted(() => ({
  userId: "user-1",
  user: { id: "user-1", email: "buyer@example.com", role: "USER" },
  product: {
    id: "p1",
    name: "Papad",
    stock: 10,
    productvariant: [{ id: "v1", label: "250g", price: 100 }],
  } as any,
  // prisma.order.findFirst result (duplicate payment / webhook lookup)
  findFirst: null as any,
  // prisma.order.findUnique result (final order returned to the client)
  findUnique: null as any,
  orderCreate: null as any,
  orderUpdates: [] as any[],
  refundCreates: [] as any[],
  stockUpdates: [] as any[],
  refundCalls: [] as any[],
}));

vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: (name: string) =>
      name === "userId" ? { value: h.userId } : undefined,
  }),
}));

vi.mock("@/lib/csrf", () => ({ validateCsrfToken: async () => true }));

vi.mock("@/lib/prisma", () => {
  const tx = {
    product: {
      findUnique: async () => ({ stock: 10, name: h.product.name }),
      update: async (args: any) => {
        h.stockUpdates.push(args);
        return { id: args.where.id };
      },
    },
    order: {
      create: async (args: any) => {
        h.orderCreate = args.data;
        return { id: "order-1", ...args.data };
      },
      update: async (args: any) => {
        h.orderUpdates.push(args.data);
        return { ...h.findFirst, ...args.data };
      },
    },
    orderitem: { createMany: async () => ({ count: 1 }) },
    coupon: { updateMany: async () => ({ count: 1 }) },
    cartitem: { deleteMany: async () => ({ count: 1 }) },
  };

  return {
    prisma: {
      product: {
        findMany: async () => [h.product],
        update: tx.product.update,
      },
      coupon: { findUnique: async () => null, updateMany: tx.coupon.updateMany },
      order: {
        findFirst: async () => h.findFirst,
        findUnique: async () => h.findUnique,
        update: tx.order.update,
      },
      refund: {
        create: async (args: any) => {
          h.refundCreates.push(args.data);
          return { id: "refund-1", ...args.data };
        },
      },
      user: { findUnique: async () => h.user },
      $transaction: async (cb: any) =>
        typeof cb === "function" ? cb(tx) : Promise.all(cb),
    },
  };
});

vi.mock("@/lib/email", () => ({
  sendAdminOrderNotification: async () => undefined,
  sendCustomerOrderConfirmation: async () => undefined,
  sendAdminOrderStatusUpdate: async () => undefined,
  sendCustomerOrderStatusUpdate: async () => undefined,
  resolveCustomerEmail: () => "buyer@example.com",
  buildOrderEmailData: () => ({}),
}));

vi.mock("@/lib/activity", () => ({
  logActivity: async () => undefined,
  checkLowStock: async () => undefined,
}));

vi.mock("next/server", async (importOriginal) => {
  const mod = await importOriginal<typeof import("next/server")>();
  return { ...mod, after: () => undefined };
});

type Reply = { status?: number; body: unknown };

/** Stub fetch at the Cashfree boundary and route calls by method + path. */
function cashfreeFetch(handler: (url: string, init: any) => Reply) {
  return vi.fn(async (input: any, init: any = {}) => {
    const url = String(typeof input === "string" ? input : input?.url);
    const reply = handler(url, init);
    return new Response(JSON.stringify(reply.body), {
      status: reply.status ?? 200,
      headers: { "Content-Type": "application/json" },
    });
  });
}

const baseOrderBody = {
  fullName: "Adinath Gaware",
  email: "buyer@example.com",
  phone: "9876543210",
  address1: "12 Main Road",
  city: "Nagpur",
  state: "Maharashtra",
  pincode: "440001",
  items: [{ productId: "p1", quantity: 1 }],
};

// Shipping is now priced from the delivery pincode and the parcel weight.
const expectedShipping = (subtotal: number) =>
  calculateShippingFee(subtotal, "Maharashtra", {
    pincode: baseOrderBody.pincode,
    totalWeight: 500,
  });

const cashfreeEnv = () => {
  vi.stubEnv("CASHFREE_APP_ID", "TEST_APP_ID");
  vi.stubEnv("CASHFREE_SECRET_KEY", "test_secret_key");
  vi.stubEnv("CASHFREE_MODE", "sandbox");
};

beforeEach(() => {
  h.user = { id: "user-1", email: "buyer@example.com", role: "USER" };
  h.findFirst = null;
  h.findUnique = null;
  h.orderCreate = null;
  h.orderUpdates.length = 0;
  h.refundCreates.length = 0;
  h.stockUpdates.length = 0;
  h.refundCalls.length = 0;
  cashfreeEnv();
});

describe("POST /api/payment/init", () => {
  it("refuses to start an online payment when Cashfree is not configured", async () => {
    vi.stubEnv("CASHFREE_APP_ID", "");
    vi.stubEnv("CASHFREE_SECRET_KEY", "");
    const fetchMock = cashfreeFetch(() => ({ body: {} }));
    vi.stubGlobal("fetch", fetchMock);

    const { POST } = await import("@/app/api/payment/init/route");
    const res = await POST(
      new Request("http://localhost/api/payment/init", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-csrf-token": "t" },
        body: JSON.stringify(baseOrderBody),
      }),
    );

    expect(res.status).toBe(501);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("creates a sandbox Cashfree order and returns its payment session", async () => {
    const subtotal = 100;
    const shipping = expectedShipping(subtotal);
    const fetchMock = cashfreeFetch((url) => {
      expect(url).toBe("https://sandbox.cashfree.com/pg/orders");
      return {
        body: {
          order_id: "cf_order_1",
          payment_session_id: "session_123",
          order_amount: subtotal + shipping,
        },
      };
    });
    vi.stubGlobal("fetch", fetchMock);

    const { POST } = await import("@/app/api/payment/init/route");
    const res = await POST(
      new Request("http://localhost/api/payment/init", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-csrf-token": "t" },
        body: JSON.stringify(baseOrderBody),
      }),
    );

    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body).toMatchObject({
      cashfreeOrderId: "cf_order_1",
      paymentSessionId: "session_123",
      mode: "sandbox",
      appId: "TEST_APP_ID",
      currency: "INR",
      amount: (subtotal + shipping) * 100,
    });

    const init = fetchMock.mock.calls[0][1];
    expect(init.headers["x-client-id"]).toBe("TEST_APP_ID");
    expect(init.headers["x-client-secret"]).toBe("test_secret_key");
  });
});

describe("POST /api/checkout (online payment verification)", () => {
  const orderVerified = () => {
    const total = 100 + expectedShipping(100);
    return cashfreeFetch((url) => {
      if (url.endsWith("/payments")) {
        return {
          body: [{ payment_status: "SUCCESS", cf_payment_id: 777 }],
        };
      }
      return {
        body: { order_id: "cf_order_1", order_status: "PAID", order_amount: total },
      };
    });
  };

  it("rejects an order Cashfree has not marked as PAID", async () => {
    vi.stubGlobal(
      "fetch",
      cashfreeFetch(() => ({
        body: { order_id: "cf_order_1", order_status: "ACTIVE", order_amount: 100 },
      })),
    );

    const { POST } = await import("@/app/api/checkout/route");
    const res = await POST(
      new Request("http://localhost/api/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-csrf-token": "t" },
        body: JSON.stringify({
          ...baseOrderBody,
          paymentType: "Cashfree",
          cashfreeOrderId: "cf_order_1",
        }),
      }),
    );

    expect(res.status).toBe(400);
    expect((await res.json()).error).toMatch(/not completed/i);
    expect(h.orderCreate).toBeNull();
  });

  it("creates a CONFIRMED order and stores the Cashfree payment id", async () => {
    h.findUnique = {
      id: "order-1",
      email: "buyer@example.com",
      userId: "user-1",
      status: "CONFIRMED",
      orderitem: [],
      user: { id: "user-1", name: "Adinath", email: "buyer@example.com" },
    };
    vi.stubGlobal("fetch", orderVerified());

    const { POST } = await import("@/app/api/checkout/route");
    const res = await POST(
      new Request("http://localhost/api/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-csrf-token": "t" },
        body: JSON.stringify({
          ...baseOrderBody,
          paymentType: "Cashfree",
          cashfreeOrderId: "cf_order_1",
        }),
      }),
    );

    expect(res.status).toBe(200);
    expect(h.orderCreate).toMatchObject({
      paymentType: "Cashfree",
      status: "CONFIRMED",
      cashfreeOrderId: "cf_order_1",
      cashfreePaymentId: "777",
      totalAmount: 100 + expectedShipping(100),
    });
    // Stock is decremented inside the same transaction.
    expect(h.stockUpdates).toHaveLength(1);
    expect(h.stockUpdates[0].data).toEqual({ stock: { decrement: 1 } });
  });

  it("rejects a replayed payment id", async () => {
    h.findFirst = { id: "order-existing" };
    vi.stubGlobal("fetch", orderVerified());

    const { POST } = await import("@/app/api/checkout/route");
    const res = await POST(
      new Request("http://localhost/api/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-csrf-token": "t" },
        body: JSON.stringify({
          ...baseOrderBody,
          paymentType: "Cashfree",
          cashfreeOrderId: "cf_order_1",
        }),
      }),
    );

    expect(res.status).toBe(400);
    expect((await res.json()).error).toMatch(/already been used/i);
    expect(h.orderCreate).toBeNull();
  });
});

describe("POST /api/payment/webhook", () => {
  const timestamp = "1712345678";
  const sign = (raw: string) =>
    crypto
      .createHmac("sha256", "test_secret_key")
      .update(timestamp + raw)
      .digest("base64");

  const send = async (event: unknown, signature?: string) => {
    const raw = JSON.stringify(event);
    const { POST } = await import("@/app/api/payment/webhook/route");
    return POST(
      new Request("http://localhost/api/payment/webhook", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-webhook-timestamp": timestamp,
          "x-webhook-signature": signature ?? sign(raw),
        },
        body: raw,
      }),
    );
  };

  it("rejects a webhook with a bad signature", async () => {
    h.findFirst = { id: "order-1", status: "PENDING" };
    const res = await send(
      { type: "PAYMENT_SUCCESS_WEBHOOK", data: {} },
      "not-a-valid-signature",
    );
    expect(res.status).toBe(400);
    expect(h.orderUpdates).toHaveLength(0);
  });

  it("confirms the order on a valid PAYMENT_SUCCESS_WEBHOOK", async () => {
    h.findFirst = {
      id: "order-1",
      status: "PENDING",
      email: "buyer@example.com",
      cashfreePaymentId: null,
      orderitem: [],
      user: { email: "buyer@example.com" },
    };

    const res = await send({
      type: "PAYMENT_SUCCESS_WEBHOOK",
      data: {
        order: { order_id: "cf_order_1" },
        payment: { cf_payment_id: 987654 },
      },
    });

    expect(res.status).toBe(200);
    expect(h.orderUpdates).toHaveLength(1);
    expect(h.orderUpdates[0]).toMatchObject({
      status: "CONFIRMED",
      cashfreePaymentId: "987654",
    });
  });

  it("cancels the order and restores stock on PAYMENT_FAILED_WEBHOOK", async () => {
    h.findFirst = {
      id: "order-1",
      status: "PENDING",
      email: "buyer@example.com",
      orderitem: [{ productId: "p1", quantity: 2 }],
      user: { id: "user-1", name: "Adinath", email: "buyer@example.com" },
    };

    const res = await send({
      type: "PAYMENT_FAILED_WEBHOOK",
      data: { order: { order_id: "cf_order_1" } },
    });

    expect(res.status).toBe(200);
    expect(h.orderUpdates[0]).toMatchObject({ status: "CANCELLED" });
    expect(h.stockUpdates[0].data).toEqual({ stock: { increment: 2 } });
  });
});

describe("POST /api/refunds", () => {
  const request = (body: unknown) =>
    new Request("http://localhost/api/refunds", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-csrf-token": "t" },
      body: JSON.stringify(body),
    });

  it("rejects a non-admin caller", async () => {
    const fetchMock = cashfreeFetch(() => ({ body: {} }));
    vi.stubGlobal("fetch", fetchMock);

    const { POST } = await import("@/app/api/refunds/route");
    const res = await POST(request({ orderId: "order-1", amount: 100 }));

    expect(res.status).toBe(401);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("rejects an order that was never paid online", async () => {
    h.user = { id: "admin-1", email: "owner@example.com", role: "ADMIN" };
    h.findUnique = { id: "order-1", cashfreeOrderId: null, refund: [] };

    const { POST } = await import("@/app/api/refunds/route");
    const res = await POST(request({ orderId: "order-1", amount: 100 }));

    expect(res.status).toBe(400);
    expect((await res.json()).error).toMatch(/no Cashfree order/i);
  });

  it("creates a Cashfree refund and records it against the order", async () => {
    h.user = { id: "admin-1", email: "owner@example.com", role: "ADMIN" };
    h.findUnique = {
      id: "order-1",
      cashfreeOrderId: "cf_order_1",
      totalAmount: 100,
      refund: [],
    };
    const fetchMock = cashfreeFetch((url, init) => {
      h.refundCalls.push({ url, body: JSON.parse(init.body) });
      return { body: { cf_refund_id: "rfnd_123", refund_status: "SUCCESS" } };
    });
    vi.stubGlobal("fetch", fetchMock);

    const { POST } = await import("@/app/api/refunds/route");
    const res = await POST(
      request({ orderId: "order-1", amount: 100, reason: "Damaged" }),
    );

    expect(res.status).toBe(200);
    expect(h.refundCalls[0].url).toBe(
      "https://sandbox.cashfree.com/pg/orders/cf_order_1/refunds",
    );
    expect(h.refundCalls[0].body).toMatchObject({ refund_amount: 100 });
    expect(h.refundCalls[0].body.refund_id).toMatch(/^refund_/);
    expect(h.refundCreates[0]).toMatchObject({
      orderId: "order-1",
      amount: 100,
      reason: "Damaged",
      cashfreeRefundId: "rfnd_123",
      status: "PROCESSED",
    });
  });

  it("refuses a second refund for the same order", async () => {
    h.user = { id: "admin-1", email: "owner@example.com", role: "ADMIN" };
    h.findUnique = {
      id: "order-1",
      cashfreeOrderId: "cf_order_1",
      refund: [{ id: "refund-existing" }],
    };
    const fetchMock = cashfreeFetch(() => ({ body: {} }));
    vi.stubGlobal("fetch", fetchMock);

    const { POST } = await import("@/app/api/refunds/route");
    const res = await POST(request({ orderId: "order-1", amount: 100 }));

    expect(res.status).toBe(400);
    expect((await res.json()).error).toMatch(/already has a refund/i);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
