"use client";

import ErrorFallback from "@/components/Errors/ErrorFallback";

export default function Error({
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
      title="Something went wrong"
      description="We encountered an unexpected error. Please try again or contact us if the problem persists."
      error={error}
      onRetry={unstable_retry ?? reset}
    />
  );
}
