"use client";

import ErrorFallback from "@/components/Errors/ErrorFallback";

export default function AdminError({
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
      title="Dashboard failed to load"
      description="We couldn't load the admin dashboard. Your data is safe — try again."
      error={error}
      onRetry={unstable_retry ?? reset}
      homeHref="/"
      homeLabel="Back to store"
    />
  );
}
