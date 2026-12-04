"use client";

import ErrorFallback from "@/components/Errors/ErrorFallback";

export default function ForgotPasswordError({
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
      title="Password reset is unavailable"
      description="The password reset page failed to load. Please try again."
      error={error}
      onRetry={unstable_retry ?? reset}
      homeHref="/login"
      homeLabel="Back to sign in"
    />
  );
}
