"use client";

import ErrorFallback from "@/components/Errors/ErrorFallback";

export default function OrdersError({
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
      title="Orders couldn't load"
      description="We couldn't load your order history. Please try again."
      error={error}
      onRetry={unstable_retry ?? reset}
      homeHref="/"
      homeLabel="Go home"
    />
  );
}
