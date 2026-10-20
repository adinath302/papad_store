import { prisma } from "@/lib/prisma";

export type FeaturedReview = {
  id: string;
  name: string;
  rating: number;
  comment: string;
  createdAt: string;
  product: { name: string };
};

export async function getFeaturedReviews(): Promise<FeaturedReview[]> {
  try {
    const reviews = await prisma.review.findMany({
      where: { rating: { gte: 4 } },
      orderBy: { createdAt: "desc" },
      take: 6,
      select: {
        id: true,
        name: true,
        rating: true,
        comment: true,
        createdAt: true,
        product: { select: { name: true } },
      },
    });

    const data: FeaturedReview[] = reviews.map(
      (r: {
        id: string;
        name: string;
        rating: number;
        comment: string;
        createdAt: Date;
        product: { name: string };
      }) => ({
        id: r.id,
        name: r.name,
        rating: r.rating,
        comment: r.comment,
        createdAt: r.createdAt.toISOString(),
        product: { name: r.product.name },
      }),
    );

    return data;
  } catch {
    return [];
  }
}
