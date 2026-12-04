"use client";

import ErrorFallback from "@/components/Errors/ErrorFallback";

export default function ProfileError({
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
      title="Your account couldn't load"
      description="We couldn't load your profile details. Please try again."
      error={error}
      onRetry={unstable_retry ?? reset}
      homeHref="/"
      homeLabel="Go home"
    />
  );
}
