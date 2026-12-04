"use client";

import ErrorFallback from "@/components/Errors/ErrorFallback";

export default function InvoiceError({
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
      title="Invoice couldn't load"
      description="We couldn't generate this invoice. Please try again."
      error={error}
      onRetry={unstable_retry ?? reset}
      homeHref="/orders"
      homeLabel="My orders"
    />
  );
}
