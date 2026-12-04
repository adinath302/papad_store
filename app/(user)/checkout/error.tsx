"use client";

import ErrorFallback from "@/components/Errors/ErrorFallback";

export default function CheckoutError({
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
      title="Checkout couldn't complete"
      description="Something went wrong during checkout. If you were charged, your order is safe — please check your orders before paying again."
      error={error}
      onRetry={unstable_retry ?? reset}
      homeHref="/orders"
      homeLabel="My orders"
    />
  );
}
