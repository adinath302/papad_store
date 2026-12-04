const PER_PAGE = 12;

export default async function ProductPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined };
}) {
  const params = await searchParams;
  const search =
    typeof params.search === "string" ? params.search.trim() : "";
  const category =
    typeof params.category === "string" ? params.category.trim() : "";
  const sort =
    typeof params.sort === "string" ? params.sort.trim() : "featured";
  const inStock = params.inStock === "true";
  const page = Math.max(1, parseInt(typeof params.page === "string" ? params.page : "1") || 1);

  const where: Record<string, unknown> = {};

  if (search) {
    where.OR = [
      { name: { contains: search } },
      { nameMarathi: { contains: search } },
      { description: { contains: search } },
    ];
  }

  if (category) {
    where.productType = category;
  }

  if (inStock) {
    where.stock = { gt: 0 };
  }

  let products: any[] = [];
  let totalCount = 0;
  try {
    const [rows, count] = await Promise.all([
      prisma.product.findMany({
        where,
        include: { productvariant: true },
        skip: (page - 1) * PER_PAGE,
        take: PER_PAGE,
        cacheQuery: true,
      }),
      prisma.product.count({ where, cacheQuery: true }),
    ]);
    products = serializeProducts(await attachReviewStats(rows));
    totalCount = count;
  } catch (error) {
    console.error("PRODUCTS PAGE ERROR:", error);
  }