"use client";

import { useState, useEffect, startTransition } from "react";
import { useRouter } from "next/navigation";
import Image from "@/components/ui/ImageWithSkeleton";
import Link from "next/link";
import {
  Plus,
  Minus,
  Loader2,
  ShoppingBag,
  Check,
  Heart,
  Share2,
  ShieldCheck,
  Truck,
  Ban,
  Clock,
  Zap,
} from "lucide-react";
import { addToGuestCart, isLoggedIn, notifyCartUpdate } from "@/lib/guest-cart";
import { isInGuestWishlist, toggleGuestWishlist } from "@/lib/guest-wishlist";
import { fetchCsrf } from "@/lib/csrf-client";
import dynamic from "next/dynamic";
import { useToast } from "@/components/Toast/ToastProvider";
import ProductGallery from "@/components/ProductGallery";
import StockNotificationForm from "@/components/StockNotificationForm";
import { useSiteImages } from "@/lib/useSiteImages";

// Below-the-fold sections load after hydration, so they stay out of the
// first script bundle on mobile.
const ProductReviews = dynamic(() => import("./ProductReviews"), {
  ssr: false,
  loading: () => <div className="mt-16 h-48 rounded-2xl bg-white/70 animate-pulse" />,
});
const RecentlyViewed = dynamic(() => import("@/components/RecentlyViewed"), {
  ssr: false,
});

export default function ProductDetails({
  product,
  relatedProducts,
}: {
  product: {
    id: string;
    name: string;
    nameMarathi?: string;
    image: string | null;
    stock: number | null;
    description?: string;
    productvariant: { id: string; price: number; label: string }[];
    productimage: { id: string; url: string; alt: string | null }[];
  };
  relatedProducts?: any[];
}) {
  const [selectedVariant, setSelectedVariant] = useState(
    product.productvariant?.[0] ?? null,
  );
  const [quantity, setQuantity] = useState(1);
  const [loading, setLoading] = useState(false);
  const [buying, setBuying] = useState(false);
  const [added, setAdded] = useState(false);
  const [wishlisted, setWishlisted] = useState(false);
  const router = useRouter();
  const { toast } = useToast();
  const { getImage } = useSiteImages();

  const hasVariants = product.productvariant?.length > 0;

  const addToCart = async (): Promise<boolean> => {
    if (!selectedVariant) return false;
    setLoading(true);
    try {
      if (!isLoggedIn()) {
        addToGuestCart({
          productId: product.id,
          variantId: selectedVariant?.id,
          name: product.name,
          image: product.image || null,
          quantity,
          price: selectedVariant.price,
        });
        setAdded(true);
        setTimeout(() => setAdded(false), 2000);
        setLoading(false);
        return true;
      }

      const res = await fetchCsrf("/api/cart", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          productId: product.id,
          variantId: selectedVariant?.id,
          quantity,
        }),
      });
      const data = await res.json();
      if (data.error) {
        toast(data.error, "error");
        return false;
      }
      setAdded(true);
      setTimeout(() => setAdded(false), 2000);
      notifyCartUpdate();
      return true;
    } catch {
      toast("Something went wrong.", "error");
      return false;
    } finally {
      setLoading(false);
    }
  };

  const buyNow = async () => {
    setBuying(true);
    const ok = await addToCart();
    setBuying(false);
    if (ok) router.push("/checkout");
  };

  const toggleWishlist = async () => {
    if (isLoggedIn()) {
      const res = await fetchCsrf("/api/wishlist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ productId: product.id }),
      });
      const data = await res.json();
      if (data.error) {
        toast(data.error, "error");
        return;
      }
      setWishlisted(Boolean(data.added));
      toast(data.added ? "Added to wishlist" : "Removed from wishlist", "success");
      return;
    }
    const nowSaved = toggleGuestWishlist(product.id);
    setWishlisted(nowSaved);
    toast(nowSaved ? "Added to wishlist" : "Removed from wishlist", "success");
  };

  const shareProduct = async () => {
    const url = window.location.href;
    const shareData = { title: product.name, text: product.name, url };
    if (navigator.share) {
      try {
        await navigator.share(shareData);
        return;
      } catch {
        return;
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      toast("Link copied", "success");
    } catch {
      toast("Could not copy the link", "error");
    }
  };

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      if (!isLoggedIn()) {
        startTransition(() => setWishlisted(isInGuestWishlist(product.id)));
        return;
      }
      try {
        const res = await fetch("/api/wishlist");
        if (!res.ok) return;
        const data = await res.json();
        const saved =
          Array.isArray(data) && data.some((item: any) => item.productId === product.id);
        if (!cancelled) startTransition(() => setWishlisted(Boolean(saved)));
      } catch {}
    };
    load();
    return () => {
      cancelled = true;
    };
  }, [product.id]);

  const outOfStock = product.stock === 0;
  useEffect(() => {
    const loggedIn = document.cookie.includes("isLoggedIn=true");
    if (loggedIn) {
      fetchCsrf("/api/recently-viewed", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ productId: product.id }),
      }).catch(() => {});
    } else {
      try {
        const raw = localStorage.getItem("papad_recently_viewed");
        let viewed: { id: string; name: string; image: string | null; price: number }[] = raw ? JSON.parse(raw) : [];
        viewed = viewed.filter((v) => v.id !== product.id);
        const prices = product.productvariant?.map((v: any) => v.price);
        viewed.unshift({
          id: product.id,
          name: product.name,
          image: product.image || null,
          price: prices?.length ? Math.min(...prices) : 0,
        });
        viewed = viewed.slice(0, 8);
        localStorage.setItem("papad_recently_viewed", JSON.stringify(viewed));
      } catch {}
    }
  }, [product.id, product.image, product.name, product.productvariant]);

  return (
    <div className="min-h-screen bg-[#faf8f5]">
      <div className="max-w-7xl mx-auto px-4 md:px-8 pt-28 pb-20">
        {/* Breadcrumb */}
        <nav className="flex items-center gap-2 text-xs text-stone-400 mb-8">
          <Link href="/" className="hover:text-stone-600 transition-colors">
            Home
          </Link>
          <span>/</span>
          <Link
            href="/products"
            className="hover:text-stone-600 transition-colors"
          >
            Products
          </Link>
          <span>/</span>
          <span className="text-stone-600 truncate max-w-[200px]">
            {product.name}
          </span>
        </nav>

        <div className="grid lg:grid-cols-2 gap-10 lg:gap-16">
          {/* Left: Image */}
          <div className="space-y-4">
            <div className="relative">
              {product.productimage?.length > 0 ? (
                <ProductGallery images={product.productimage} title={product.name} />
              ) : (
                <div className="relative aspect-square bg-stone-100 rounded-3xl overflow-hidden">
                  <Image
                    src={
                      product.image ||
                      getImage("product_fallback")
                    }
                    alt={product.name}
                    fill
                    loading="eager"
                    className="object-cover"
                    sizes="(max-width: 768px) 100vw, 50vw"
                  />
                </div>
              )}
              {outOfStock && (
                <div className="absolute inset-0 bg-stone-900/40 flex items-center justify-center rounded-2xl">
                  <span className="bg-white text-stone-900 text-xs font-bold uppercase tracking-wider px-5 py-2 rounded-full">
                    Out of Stock
                  </span>
                </div>
              )}
            </div>
          </div>

          {/* Right: Details */}
          <div className="flex flex-col">


            {/* Name */}
            <h1 className="text-3xl md:text-4xl lg:text-5xl font-serif text-stone-900 leading-tight">
              {product.name}
            </h1>
            {product.nameMarathi && (
              <p className="text-lg text-stone-500 mt-1">
                {product.nameMarathi}
              </p>
            )}

            {/* Price */}
            <div className="mt-6 flex items-baseline gap-3">
              {selectedVariant ? (
                <>
                  <span className="text-4xl font-bold text-stone-900">
                    ₹{selectedVariant.price}
                  </span>
                  {product.productvariant.length > 1 && (
                    <span className="text-sm text-stone-400">
                      / {selectedVariant.label}
                    </span>
                  )}
                </>
              ) : (
                <span className="text-4xl font-bold text-stone-900">
                  ₹{Math.min(
                    ...product.productvariant.map((v: any) => v.price),
                  )}
                </span>
              )}
            </div>

            {/* Description */}
            {product.description && (
              <p className="mt-6 text-stone-500 leading-relaxed">
                {product.description}
              </p>
            )}

            {/* Key highlights */}
            <div className="mt-6 grid grid-cols-2 gap-3">
              {[
                { icon: ShieldCheck, text: "100% Natural" },
                { icon: Truck, text: "Free over ₹599" },
                { icon: Ban, text: "No Returns" },
                { icon: Heart, text: "Premium Quality" },
              ].map((item) => (
                <div
                  key={item.text}
                  className="flex items-center gap-2 text-xs text-stone-500"
                >
                  <item.icon size={14} className="text-emerald-700 shrink-0" />
                  <span className="whitespace-nowrap">{item.text}</span>
                </div>
              ))}
            </div>

            {/* Fresh made notice */}
            <div className="mt-4 flex items-center gap-2 px-4 py-2.5 bg-amber-50 border border-amber-200 rounded-xl">
              <Clock size={14} className="text-amber-700 shrink-0" />
              <span className="text-xs font-semibold text-amber-800">Made Fresh — Ships in 3-7 days</span>
            </div>

            {/* No returns notice */}
            <div className="mt-2 flex items-start gap-2 px-4 py-2.5 bg-stone-100 border border-stone-200 rounded-xl">
              <Ban size={14} className="text-stone-600 shrink-0 mt-0.5" />
              <span className="text-xs text-stone-600 leading-relaxed">
                <strong className="font-semibold text-stone-800">No returns.</strong>{" "}
                Papad is a food item, so we cannot take it back after it ships. If it
                arrives damaged or wrong, send a photo within 48 hours and we will
                replace it or refund it.{" "}
                <Link href="/returns" className="underline hover:text-stone-800">
                  Read the policy
                </Link>
              </span>
            </div>

            {/* Variant Selector */}
            {hasVariants && (
              <div className="mt-8">
                <h3 className="text-xs font-bold uppercase tracking-wider text-stone-500 mb-3">
                  Select Size
                </h3>
                <div className="flex flex-wrap gap-2">
                  {product.productvariant.map((variant: any) => (
                    <button
                      key={variant.id}
                      onClick={() => setSelectedVariant(variant)}
                      className={`px-5 py-3 rounded-xl border text-sm font-medium transition-all ${
                        selectedVariant?.id === variant.id
                          ? "bg-emerald-800 text-white border-emerald-800 shadow-md"
                          : "bg-white border-stone-200 text-stone-700 hover:border-stone-400"
                      }`}
                    >
                      {variant.label}
                      <span
                        className={`block text-xs mt-0.5 ${
                          selectedVariant?.id === variant.id
                            ? "text-emerald-200"
                            : "text-stone-400"
                        }`}
                      >
                        ₹{variant.price}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Quantity + Add to Cart */}
            <div className="mt-8 flex flex-col sm:flex-row items-stretch sm:items-center gap-3 sm:gap-4">
              <div className="flex items-center self-start bg-white border border-stone-200 rounded-xl">
                <button
                  aria-label="Decrease quantity"
                  onClick={() =>
                    setQuantity((prev) => (prev > 1 ? prev - 1 : 1))
                  }
                  className="p-3 hover:bg-stone-50 rounded-xl transition-colors text-stone-500"
                >
                  <Minus size={18} />
                </button>
                <span className="w-12 text-center font-bold text-stone-900">
                  {quantity}
                </span>
                <button
                  aria-label="Increase quantity"
                  onClick={() => setQuantity((prev) => prev + 1)}
                  className="p-3 hover:bg-stone-50 rounded-xl transition-colors text-stone-500"
                >
                  <Plus size={18} />
                </button>
              </div>

              <button
                onClick={addToCart}
                disabled={loading || buying || outOfStock || !selectedVariant}
                className="flex-1 bg-emerald-800 hover:bg-emerald-700 text-white py-4 px-8 rounded-xl font-bold text-sm tracking-wide transition-all disabled:bg-stone-300 disabled:cursor-not-allowed flex items-center justify-center gap-2"
              >
                {loading ? (
                  <Loader2 size={20} className="animate-spin" />
                ) : outOfStock ? (
                  "Out of Stock"
                ) : added ? (
                  <>
                    <Check size={20} /> Added to Cart
                  </>
                ) : (
                  <>
                    <ShoppingBag size={20} /> Add to Cart
                  </>
                )}
              </button>
            </div>

            {/* Buy now */}
            <button
              onClick={buyNow}
              disabled={loading || buying || outOfStock || !selectedVariant}
              className="mt-3 w-full border border-emerald-800 text-emerald-800 hover:bg-emerald-50 py-4 px-8 rounded-xl font-bold text-sm tracking-wide transition-colors disabled:border-stone-200 disabled:text-stone-400 disabled:hover:bg-white flex items-center justify-center gap-2"
            >
              {buying ? (
                <Loader2 size={20} className="animate-spin" />
              ) : (
                <>
                  <Zap size={20} /> Buy Now
                </>
              )}
            </button>

            {/* Stock info */}
            {!outOfStock && product.stock != null && (
              <p className="mt-4 text-xs text-stone-400">
                {product.stock > 10
                  ? "In stock"
                  : product.stock > 0
                    ? `Only ${product.stock} left`
                    : "Out of stock"}
              </p>
            )}

            <StockNotificationForm productId={product.id} inStock={(product.stock ?? 0) > 0} />

            {/* Share */}
            <div className="mt-8 pt-8 border-t border-stone-200 flex flex-wrap items-center gap-4">
              <button
                onClick={shareProduct}
                className="flex items-center gap-2 text-xs text-stone-400 hover:text-stone-600 transition-colors"
              >
                <Share2 size={14} />
                Share
              </button>
              <button
                onClick={toggleWishlist}
                className="flex items-center gap-2 text-xs text-stone-400 hover:text-red-500 transition-colors"
              >
                <Heart
                  size={14}
                  className={wishlisted ? "fill-red-500 text-red-500" : undefined}
                />
                {wishlisted ? "Saved" : "Wishlist"}
              </button>
            </div>
          </div>
        </div>

        {/* Related Products */}
        {relatedProducts && relatedProducts.length > 0 && (
          <section className="mt-20">
            <div className="flex items-center justify-between mb-8">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[0.3em] text-emerald-800 mb-1">
                  You May Also Like
                </p>
                <h2 className="text-2xl font-serif text-stone-900">
                  Related Products
                </h2>
              </div>
              <Link
                href="/products"
                className="text-xs font-bold uppercase tracking-wider text-stone-500 hover:text-stone-800 transition-colors"
              >
                View All →
              </Link>
            </div>
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 md:gap-6">
              {relatedProducts.slice(0, 4).map((rp: any) => (
                <RelatedProductCard key={rp.id} product={rp} />
              ))}
            </div>
          </section>
        )}

        <ProductReviews productId={product.id} />

        <RecentlyViewed />
      </div>
    </div>
  );
}

function RelatedProductCard({ product }: { product: any }) {
  const price = product.productvariant?.length
    ? Math.min(...product.productvariant.map((v: any) => v.price))
    : 0;
  const { getImage } = useSiteImages();

  return (
    <Link
      href={`/products/${product.id}`}
      className="group bg-white rounded-xl border border-stone-200 overflow-hidden hover:shadow-md transition-shadow"
    >
      <div className="relative aspect-square bg-stone-100">
        <Image
          src={
            product.image ||
            (Array.isArray(product.productimage) && product.productimage.length > 0
              ? product.productimage[0].url
              : getImage("product_fallback"))
          }
          alt={product.name}
          fill
          loading="lazy"
          sizes="(max-width: 768px) 50vw, 25vw"
          className="object-cover group-hover:scale-105 transition-transform duration-500"
        />
      </div>
      <div className="p-4">
        <h3 className="text-sm font-semibold text-stone-900 line-clamp-1">
          {product.name}
        </h3>
        <p className="text-base font-bold text-stone-900 mt-1">₹{price}</p>
      </div>
    </Link>
  );
}
