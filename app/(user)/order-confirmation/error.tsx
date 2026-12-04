"use client";

import ErrorFallback from "@/components/Errors/ErrorFallback";

export default function OrderConfirmationError({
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
      title="Confirmation couldn't load"
      description="Your order may already be placed. Check your orders before trying again."
      error={error}
      onRetry={unstable_retry ?? reset}
      homeHref="/orders"
      homeLabel="My orders"
    />
  );
}
