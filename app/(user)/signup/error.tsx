"use client";

import ErrorFallback from "@/components/Errors/ErrorFallback";

export default function SignupError({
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
      title="Sign up is unavailable"
      description="The sign-up page failed to load. Please try again."
      error={error}
      onRetry={unstable_retry ?? reset}
      homeHref="/signup"
      homeLabel="Reload sign up"
    />
  );
}
