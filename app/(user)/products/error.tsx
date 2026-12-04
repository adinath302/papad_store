"use client";

import ErrorFallback from "@/components/Errors/ErrorFallback";

export default function ProductsError({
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
      title="Products couldn't load"
      description="We couldn't fetch the product list right now. Please try again in a moment."
      error={error}
      onRetry={unstable_retry ?? reset}
      homeHref="/products"
      homeLabel="All products"
    />
  );
}
