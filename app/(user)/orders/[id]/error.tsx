"use client";

import ErrorFallback from "@/components/Errors/ErrorFallback";

export default function OrderDetailError({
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
      title="This order couldn't load"
      description="We couldn't open this order's details. Try again, or go back to your order list."
      error={error}
      onRetry={unstable_retry ?? reset}
      homeHref="/orders"
      homeLabel="My orders"
    />
  );
}
