import { prisma } from "@/lib/prisma";

export type ReviewStats = {
  ratingAvg: number | null;
  reviewCount: number;
};

export async function attachReviewStats<T extends { id: string }>(
  products: T[],
): Promise<(T & ReviewStats)[]> {
  if (products.length === 0) return [];

  const rows = await prisma.review.groupBy({
    by: ["productId"],
    where: { productId: { in: products.map((p) => p.id) } },
    _avg: { rating: true },
    _count: true,
  });

  const stats = new Map<string, ReviewStats>();
  for (const row of rows) {
    const count = typeof row._count === "number" ? row._count : 0;
    const avg = row._avg?.rating ?? 0;
    stats.set(row.productId, {
      ratingAvg: count > 0 ? Math.round(avg * 10) / 10 : null,
      reviewCount: count,
    });
  }

  return products.map((product) => ({
    ...product,
    ratingAvg: stats.get(product.id)?.ratingAvg ?? null,
    reviewCount: stats.get(product.id)?.reviewCount ?? 0,
  }));
}
