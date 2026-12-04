"use client";

import ErrorFallback from "@/components/Errors/ErrorFallback";

export default function LoginError({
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
      title="Sign in is unavailable"
      description="The sign-in page failed to load. Please try again."
      error={error}
      onRetry={unstable_retry ?? reset}
      homeHref="/login"
      homeLabel="Reload sign in"
    />
  );
}
