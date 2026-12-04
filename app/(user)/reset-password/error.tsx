"use client";

import ErrorFallback from "@/components/Errors/ErrorFallback";

export default function ResetPasswordError({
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
      description="We couldn't load the reset form. Request a fresh link and try again."
      error={error}
      onRetry={unstable_retry ?? reset}
      homeHref="/forgot-password"
      homeLabel="Request a link"
    />
  );
}
