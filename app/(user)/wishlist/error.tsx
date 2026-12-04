"use client";

import ErrorFallback from "@/components/Errors/ErrorFallback";

export default function WishlistError({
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
      title="Wishlist couldn't load"
      description="We couldn't load your saved items. Please try again."
      error={error}
      onRetry={unstable_retry ?? reset}
      homeHref="/products"
      homeLabel="Browse products"
    />
  );
}
