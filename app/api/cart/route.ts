import { validateCsrfToken } from "@/lib/csrf";
import { prisma } from "@/lib/prisma";
import { cookies } from "next/headers";

export async function POST(req: Request) {
  try {
    const csrfToken = req.headers.get("x-csrf-token");
    if (!(await validateCsrfToken(csrfToken))) {
      return Response.json({ error: "Invalid CSRF token" }, { status: 403 });
    }

    const body = await req.json();
    const { productId, variantId, quantity } = body;

    const cookieStore = await cookies();
    const userId = cookieStore.get("userId")?.value;

    if (!userId) {
      return Response.json({ error: "Not logged in" }, { status: 401 });
    }

    if (!quantity || !Number.isInteger(quantity) || quantity < 1) {
      return Response.json({ error: "Invalid quantity" }, { status: 400 });
    }

    if (typeof productId !== "string" || !productId) {
      return Response.json({ error: "Invalid product" }, { status: 400 });
    }

    if (variantId != null && typeof variantId !== "string") {
      return Response.json({ error: "Invalid variant" }, { status: 400 });
    }

    const product = await prisma.product.findUnique({
      where: { id: productId },
      select: {
        id: true,
        stock: true,
        productvariant: { select: { id: true } },
      },
    });

    if (!product) {
      return Response.json({ error: "Product not found" }, { status: 404 });
    }

    if (
      variantId &&
      !product.productvariant.some((variant) => variant.id === variantId)
    ) {
      return Response.json(
        { error: "Selected variant is not available for this product" },
        { status: 400 },
      );
    }

    const existingItem = await prisma.cartitem.findFirst({
      where: {
        userId,
        productId,
        variantId: variantId || null,
      },
    });

    const requestedQuantity = (existingItem?.quantity ?? 0) + quantity;

    if (product.stock != null && requestedQuantity > product.stock) {
      return Response.json(
        {
          error:
            product.stock > 0
              ? `Only ${product.stock} left in stock`
              : "This product is out of stock",
        },
        { status: 409 },
      );
    }

    if (existingItem) {
      const updatedItem = await prisma.cartitem.update({
        where: { id: existingItem.id },
        data: { quantity: requestedQuantity },
      });
      return Response.json(updatedItem);
    }

    const item = await prisma.cartitem.create({
      data: {
        productId,
        variantId: variantId || null,
        userId,
        quantity,
      },
    });

    return Response.json(item);
  } catch (error: any) {
    console.error("CART POST ERROR:", error);
    return Response.json({ error: "Failed to add item to cart" }, { status: 500 });
  }
}

export async function GET() {
  try {
    const cookieStore = await cookies();
    const userId = cookieStore.get("userId")?.value;

    if (!userId) {
      return Response.json([], { status: 200 });
    }

    const items = await prisma.cartitem.findMany({
      where: { userId },
      include: {
        product: {
          include: { productvariant: true },
        },
      },
    });

    return Response.json(items);
  } catch (error: any) {
    console.error("CART GET ERROR:", error);
    return Response.json({ error: "Failed to load cart" }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  try {
    const csrfToken = req.headers.get("x-csrf-token");
    if (!(await validateCsrfToken(csrfToken))) {
      return Response.json({ error: "Invalid CSRF token" }, { status: 403 });
    }

    const { searchParams } = new URL(req.url);
    const id = searchParams.get("id");

    if (!id) {
      return Response.json({ error: "Missing ID" }, { status: 400 });
    }

    const cookieStore = await cookies();
    const userId = cookieStore.get("userId")?.value;

    const item = await prisma.cartitem.findUnique({ where: { id } });
    if (!item) {
      return Response.json({ error: "Item not found" }, { status: 404 });
    }
    if (item.userId !== userId) {
      return Response.json({ error: "Forbidden" }, { status: 403 });
    }

    await prisma.cartitem.delete({ where: { id } });
    return Response.json({ message: "Deleted successfully" });
  } catch (error: any) {
    console.error("DELETE ERROR:", error);
    return Response.json({ error: "Failed to remove cart item" }, { status: 500 });
  }
}

export async function PATCH(req: Request) {
  try {
    const csrfToken = req.headers.get("x-csrf-token");
    if (!(await validateCsrfToken(csrfToken))) {
      return Response.json({ error: "Invalid CSRF token" }, { status: 403 });
    }

    const body = await req.json();
    const { id, action } = body;

    const cookieStore = await cookies();
    const userId = cookieStore.get("userId")?.value;

    const item = await prisma.cartitem.findUnique({
      where: { id },
      include: { product: { select: { stock: true } } },
    });

    if (!item) {
      return Response.json({ error: "Item not found" }, { status: 404 });
    }
    if (item.userId !== userId) {
      return Response.json({ error: "Forbidden" }, { status: 403 });
    }

    let newQuantity = item.quantity;

    if (action === "increase") {
      newQuantity += 1;
    } else if (action === "decrease") {
      newQuantity -= 1;
    }

    if (newQuantity <= 0) {
      await prisma.cartitem.deleteMany({ where: { id } });
      return Response.json({ message: "Item removed" });
    }

    const availableStock = item.product?.stock ?? null;

    if (availableStock != null && newQuantity > availableStock) {
      return Response.json(
        {
          error:
            availableStock > 0
              ? `Only ${availableStock} left in stock`
              : "This product is out of stock",
        },
        { status: 409 },
      );
    }

    const updated = await prisma.cartitem.update({
      where: { id },
      data: { quantity: newQuantity },
    });

    return Response.json(updated);
  } catch (error: any) {
    console.error("PATCH ERROR:", error);
    return Response.json({ error: "Failed to update cart item" }, { status: 500 });
  }
}
