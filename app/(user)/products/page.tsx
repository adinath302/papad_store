import { unstable_cache } from "next/cache";
import { prisma } from "@/lib/prisma";
import ProductList from "@/components/Products/ProductList";
import FilterSidebar from "@/components/Products/FilterSidebar";
import SearchBar from "@/components/Products/SearchBar";
import SortSelect from "@/components/Products/SortSelect";
import { serializeProducts } from "@/lib/serialize-product";
import { attachReviewStats } from "@/lib/product-ratings";
import { reportError } from "@/lib/observability";

const PER_PAGE = 12;

/**
 * Every visit to this page used to run two database queries, and the database
 * sits in another region, so each round trip was pure latency on a page that
 * changes rarely. Results are now cached per filter combination for 30 seconds,
 * which is short enough that an admin edit or a stock change is never stale for
 * long and long enough to remove the database from the common path.
 */
const loadProducts = unstable_cache(
  async (query: {
    search: string;
    category: string;
    inStock: boolean;
    page: number;
  }) => {
    const { search, category, inStock, page } = query;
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

    const [rows, count] = await Promise.all([
      prisma.product.findMany({
        where,
        include: { productvariant: true },
        skip: (page - 1) * PER_PAGE,
        take: PER_PAGE,
      }),
      prisma.product.count({ where }),
    ]);

    return {
      products: serializeProducts(await attachReviewStats(rows)),
      totalCount: count,
    };
  },
  ["products-page"],
  { revalidate: 30, tags: ["products"] },
);

export default async function ProductPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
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

  let products: any[] = [];
  let totalCount = 0;
  try {
    const result = await loadProducts({ search, category, inStock, page });
    products = result.products;
    totalCount = result.totalCount;
  } catch (error) {
    reportError("products.page", error, {
      search,
      category,
      page,
      inStock: String(inStock),
    });
  }

  const minPrice = (item: any) => {
    const prices = (item.productvariant || [])
      .map((v: any) => Number(v.price))
      .filter((n: number) => Number.isFinite(n));
    return prices.length ? Math.min(...prices) : 0;
  };

  if (sort === "price_asc") {
    products.sort((a: any, b: any) => minPrice(a) - minPrice(b));
  } else if (sort === "price_desc") {
    products.sort((a: any, b: any) => minPrice(b) - minPrice(a));
  }

  return (
    <main className="min-h-screen bg-[#fdfdfd] pt-24 pb-20">
      <div className="max-w-[1400px] mx-auto px-4 md:px-6">
        <div className="flex flex-col md:flex-row justify-between items-end gap-6 mb-12">
          <div>
            <h1 className="text-2xl md:text-3xl font-serif text-zinc-900">
              Our Collection
            </h1>
            <p className="text-zinc-500 text-sm mt-1">
              {search
                ? `Results for "${search}"`
                : "Showing all authentic varieties"}
            </p>
          </div>
          <div className="w-full md:w-96">
            <SearchBar initialSearch={search} />
          </div>
        </div>

        <div className="flex flex-col lg:flex-row gap-8 lg:gap-12">
          <aside className="w-full lg:w-64 shrink-0">
            <FilterSidebar
              selectedCategory={category}
              inStock={inStock}
              search={search}
              sort={sort}
            />
          </aside>

          <div className="flex-1 min-w-0">
            <div className="flex justify-between items-center mb-8 pb-4 border-b border-zinc-100 gap-3">
              <span className="text-xs font-bold tracking-widest uppercase text-zinc-400">
                {totalCount} Product{totalCount !== 1 ? "s" : ""} Found
              </span>
              <SortSelect
                currentSort={sort}
                search={search}
                category={category}
                inStock={inStock}
              />
            </div>

            <ProductList
              products={products}
              totalCount={totalCount}
              currentPage={page}
              perPage={PER_PAGE}
              search={search}
              category={category}
              sort={sort}
              inStock={inStock}
            />
          </div>
        </div>
      </div>
    </main>
  );
}
