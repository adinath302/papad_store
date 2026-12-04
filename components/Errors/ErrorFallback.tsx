"use client";

import { useEffect } from "react";
import Link from "next/link";

type ErrorFallbackProps = {
  title?: string;
  description?: string;
  error?: (Error & { digest?: string }) | null;
  onRetry?: () => void;
  /** Small inline card instead of a full-page state. */
  compact?: boolean;
  /** Where the secondary action points. Defaults to home. */
  homeHref?: string;
  homeLabel?: string;
};

export default function ErrorFallback({
  title = "Something went wrong",
  description = "We hit an unexpected error. Please try again, or head back home if it keeps happening.",
  error,
  onRetry,
  compact = false,
  homeHref = "/",
  homeLabel = "Go home",
}: ErrorFallbackProps) {
  useEffect(() => {
    if (error) console.error(error);
  }, [error]);

  if (compact) {
    return (
      <div className="mx-auto my-4 w-full max-w-7xl px-4 md:px-8">
        <div className="rounded-2xl border border-amber-200 bg-amber-50/70 px-4 py-5 text-center">
          <p className="text-sm font-semibold text-stone-800">{title}</p>
          <p className="mt-1 text-xs text-stone-500">{description}</p>
          {onRetry && (
            <button
              type="button"
              onClick={onRetry}
              className="mt-3 rounded-lg bg-stone-900 px-4 py-2 text-xs font-bold text-white transition-colors hover:bg-stone-800"
            >
              Try again
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-[60vh] items-center justify-center bg-[#faf8f5] px-6 py-20">
      <div className="max-w-md text-center">
        <div className="mb-4 font-serif text-7xl text-stone-200">!</div>
        <h1 className="mb-3 font-serif text-2xl text-stone-900">{title}</h1>
        <p className="mb-2 text-sm leading-relaxed text-stone-500">
          {description}
        </p>
        {error?.digest && (
          <p className="mb-6 font-mono text-[10px] uppercase tracking-wider text-stone-400">
            Ref: {error.digest}
          </p>
        )}
        <div className="mt-6 flex items-center justify-center gap-4">
          {onRetry && (
            <button
              type="button"
              onClick={onRetry}
              className="rounded-xl bg-stone-900 px-6 py-3 text-sm font-bold text-white transition-colors hover:bg-stone-800"
            >
              Try again
            </button>
          )}
          <Link
            href={homeHref}
            className="rounded-xl border border-stone-200 bg-white px-6 py-3 text-sm font-bold text-stone-900 transition-colors hover:bg-stone-50"
          >
            {homeLabel}
          </Link>
        </div>
      </div>
    </div>
  );
}
