import { NextResponse } from "next/server";
import { validateCsrfToken } from "@/lib/csrf";
import { prisma } from "@/lib/prisma";
import { can, isOwner } from "@/lib/permissions";
import { cookies } from "next/headers";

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

    const ordered = await prisma.orderitem.count({ where: { productId: id } });
    if (ordered > 0) {
      return NextResponse.json(
        { error: "Cannot delete a product that has been ordered. Hide it by setting stock to 0 instead." },
        { status: 409 },
      );
    }

    await prisma.$transaction([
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
