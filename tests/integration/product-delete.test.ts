// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({
  deletedRefunds: [] as any[],
  deletedOrderItems: [] as any[],
  deletedProduct: null as string | null,
  orderItemCount: 2,
  isOwnerEmail: "adinathgaware23072003@gmail.com",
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

vi.mock("@/lib/prisma", () => {
  const refundDeleteMany = vi.fn(async (args: any) => {
    h.deletedRefunds.push(args);
    return { count: 1 };
  });
  const orderItemDeleteMany = vi.fn(async (args: any) => {
    h.deletedOrderItems.push(args);
    return { count: h.orderItemCount };
  });
  const productDelete = vi.fn(async (args: any) => {
    h.deletedProduct = args.where.id;
    return { id: args.where.id };
  });

  const tx = {
    refund: { deleteMany: refundDeleteMany },
    orderitem: { deleteMany: orderItemDeleteMany },
    wishlistitem: { deleteMany: async () => ({ count: 0 }) },
    review: { deleteMany: async () => ({ count: 0 }) },
    recentlyviewed: { deleteMany: async () => ({ count: 0 }) },
    stocknotification: { deleteMany: async () => ({ count: 0 }) },
    productimage: { deleteMany: async () => ({ count: 0 }) },
    productvariant: { deleteMany: async () => ({ count: 0 }) },
    cartitem: { deleteMany: async () => ({ count: 0 }) },
    product: { delete: productDelete },
  };

  return {
    prisma: {
      user: {
        findUnique: async () => ({
          id: "admin-1",
          email: h.isOwnerEmail,
          role: "ADMIN",
          permissions: {},
        }),
      },
      orderitem: {
        count: async () => h.orderItemCount,
        deleteMany: orderItemDeleteMany,
      },
      refund: { deleteMany: refundDeleteMany },
      wishlistitem: { deleteMany: async () => ({ count: 0 }) },
      review: { deleteMany: async () => ({ count: 0 }) },
      recentlyviewed: { deleteMany: async () => ({ count: 0 }) },
      stocknotification: { deleteMany: async () => ({ count: 0 }) },
      productimage: { deleteMany: async () => ({ count: 0 }) },
      productvariant: { deleteMany: async () => ({ count: 0 }) },
      cartitem: { deleteMany: async () => ({ count: 0 }) },
      product: { delete: productDelete },
      $transaction: async (ops: any[]) => Promise.all(ops),
    },
  };
});

beforeEach(() => {
  h.deletedRefunds.length = 0;
  h.deletedOrderItems.length = 0;
  h.deletedProduct = null;
  h.orderItemCount = 2;
});

describe("product deletion", () => {
  it("returns 409 when deleting an ordered product without force", async () => {
    const { DELETE } = await import("@/app/api/products/[id]/route");
    const res = await DELETE(
      new Request("http://localhost/api/products/prod-1", {
        method: "DELETE",
        headers: { "x-csrf-token": "test-token" },
      }),
      { params: Promise.resolve({ id: "prod-1" }) },
    );
    expect(res.status).toBe(409);
    const body = await res.json();
    expect(body.error).toMatch(/ordered/i);
  });

  it("force-deletes an ordered product and removes only that product's order items", async () => {
    const { DELETE } = await import("@/app/api/products/[id]/route");
    const res = await DELETE(
      new Request("http://localhost/api/products/prod-1?force=1", {
        method: "DELETE",
        headers: { "x-csrf-token": "test-token" },
      }),
      { params: Promise.resolve({ id: "prod-1" }) },
    );
    expect(res.status).toBe(200);
    expect(h.deletedProduct).toBe("prod-1");
    expect(h.deletedOrderItems).toHaveLength(1);
    expect(h.deletedOrderItems[0]).toMatchObject({
      where: { productId: "prod-1" },
    });
    // In a multi-product order, only the target product's items are removed,
    // not every item in the order.
    expect(h.deletedOrderItems[0].where).not.toHaveProperty("orderId");
  });

  it("force delete cleans up refunds for affected orders", async () => {
    const { DELETE } = await import("@/app/api/products/[id]/route");
    const res = await DELETE(
      new Request("http://localhost/api/products/prod-1?force=1", {
        method: "DELETE",
        headers: { "x-csrf-token": "test-token" },
      }),
      { params: Promise.resolve({ id: "prod-1" }) },
    );
    expect(res.status).toBe(200);
    expect(h.deletedRefunds).toHaveLength(1);
    expect(h.deletedRefunds[0].where).toMatchObject({
      order: { orderitem: { some: { productId: "prod-1" } } },
    });
  });
});
