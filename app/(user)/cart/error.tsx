"use client";

import ErrorFallback from "@/components/Errors/ErrorFallback";

export default function CartError({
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
      title="Your cart couldn't load"
      description="We couldn't open your cart. Nothing has been lost — please try again."
      error={error}
      onRetry={unstable_retry ?? reset}
      homeHref="/products"
      homeLabel="Browse products"
    />
  );
}
