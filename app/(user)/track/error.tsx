"use client";

import ErrorFallback from "@/components/Errors/ErrorFallback";

export default function TrackError({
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
      title="Tracking couldn't load"
      description="We couldn't look up your shipment right now. Please try again."
      error={error}
      onRetry={unstable_retry ?? reset}
      homeHref="/orders"
      homeLabel="My orders"
    />
  );
}
