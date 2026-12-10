import { NextResponse } from "next/server";
import { validateCsrfToken } from "@/lib/csrf";
import { prisma } from "@/lib/prisma";
import { can, isOwner } from "@/lib/permissions";
import { sendBackInStockEmail } from "@/lib/email";
import { cookies } from "next/headers";

// Tell everyone who asked to be notified once a sold-out product is available
// again. Emails that fail stay un-notified, so they are retried next time.
async function notifyStockSubscribers(productId: string, productName: string) {
  const pending = await prisma.stocknotification.findMany({
    where: { productId, notified: false },
  });

  if (pending.length === 0) return;

  const baseUrl = process.env.NEXT_PUBLIC_BASE_URL || "";
  const productUrl = `${baseUrl}/products/${productId}`;

  await Promise.all(
    pending.map(async (entry) => {
      try {
        const sent = await sendBackInStockEmail(entry.email, {
          productName,
          productUrl,
        });
        if (sent) {
          await prisma.stocknotification.update({
            where: { id: entry.id },
            data: { notified: true },
          });
        }
      } catch (error) {
        console.error("Back-in-stock notification failed:", error);
      }
    }),
  );
}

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

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const csrfToken = req.headers.get("x-csrf-token");
    if (!(await validateCsrfToken(csrfToken))) {
      return NextResponse.json({ error: "Invalid CSRF token" }, { status: 403 });
    }

    const currentUser = await getCurrentUser();
    if (!currentUser || currentUser.role !== "ADMIN") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    if (!isOwner(currentUser.email) && !can(currentUser.permissions, "products", "edit")) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const { id } = await params;
    const body = await req.json();

    const before = await prisma.product.findUnique({
      where: { id },
      select: { stock: true },
    });

    const product = await prisma.$transaction(async (tx) => {
      await tx.productvariant.deleteMany({ where: { productId: id } });
      return tx.product.update({
        where: { id },
        data: {
          name: body.name,
          nameMarathi: body.nameMarathi || null,
          description: body.description || null,
          stock: body.stock !== undefined && body.stock !== null ? Number(body.stock) : null,
          weight: body.weight ? Number(body.weight) : 200,
          image: body.image || null,
          thumbnail: body.thumbnail || body.image || null,
          productType: body.productType || "weight",
          metaTitle: body.metaTitle || null,
          metaDescription: body.metaDescription || null,
          productvariant: {
            create: (body.variants || []).map((v: any) => ({
              label: v.label,
              price: Number(v.price),
            })),
          },
        },
        include: { productvariant: true },
      });
    });

    const wasSoldOut =
      before?.stock !== null && before?.stock !== undefined && before.stock <= 0;
    const isAvailable =
      product.stock !== null && product.stock !== undefined && product.stock > 0;

    if (wasSoldOut && isAvailable) {
      await notifyStockSubscribers(product.id, product.name);
    }

    return NextResponse.json(product);
  } catch (error: any) {
    console.error(error);
    return NextResponse.json(
      { error: error.message },
      { status: 500 },
    );
  }
}

export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const csrfToken = _req.headers.get("x-csrf-token");
    if (!(await validateCsrfToken(csrfToken))) {
      return NextResponse.json({ error: "Invalid CSRF token" }, { status: 403 });
    }

    const currentUser = await getCurrentUser();
    if (!currentUser || currentUser.role !== "ADMIN") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    if (!isOwner(currentUser.email) && !can(currentUser.permissions, "products", "delete")) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const { id } = await params;

    const force = new URL(_req.url).searchParams.get("force") === "1";
    const ordered = await prisma.orderitem.count({ where: { productId: id } });
    if (ordered > 0 && !force) {
      return NextResponse.json(
        { error: "Cannot delete a product that has been ordered. Hide it by setting stock to 0 instead, or use force delete (owner only)." },
        { status: 409 },
      );
    }
    if (ordered > 0 && force && !isOwner(currentUser.email)) {
      return NextResponse.json(
        { error: "Only the owner can force-delete an ordered product." },
        { status: 403 },
      );
    }

    await prisma.$transaction([
      prisma.refund.deleteMany({ where: { order: { orderitem: { some: { productId: id } } } } }),
      prisma.orderitem.deleteMany({ where: { productId: id } }),
      prisma.wishlistitem.deleteMany({ where: { productId: id } }),
      prisma.review.deleteMany({ where: { productId: id } }),
      prisma.recentlyviewed.deleteMany({ where: { productId: id } }),
      prisma.stocknotification.deleteMany({ where: { productId: id } }),
      prisma.productimage.deleteMany({ where: { productId: id } }),
      prisma.productvariant.deleteMany({ where: { productId: id } }),
      prisma.cartitem.deleteMany({ where: { productId: id } }),
      prisma.product.delete({ where: { id } }),
    ]);

    return NextResponse.json({ success: true });
  } catch (error: any) {
    return NextResponse.json(
      { error: error?.message || "Failed to delete product" },
      { status: 500 },
    );
  }
}
