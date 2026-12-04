"use client";

import ErrorFallback from "@/components/Errors/ErrorFallback";

export default function ProductDetailError({
  error,
  unstable_retry,
  reset,
}: {
  error: Error & { digest?: string };
  unstable_retry?: () => void;
  reset?: () => void;
}) {
  return (
    <ErrorFallback
      title="This product couldn't load"
      description="We couldn't load this product's details. Try again, or browse the rest of our collection."
      error={error}
      onRetry={unstable_retry ?? reset}
      homeHref="/products"
      homeLabel="All products"
    />
  );
}
