"use client";

import ErrorFallback from "@/components/Errors/ErrorFallback";

export default function UserSectionError({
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
      title="This page could not be loaded"
      description="Something went wrong while loading this page. Please try again."
      error={error}
      onRetry={unstable_retry ?? reset}
    />
  );
}
