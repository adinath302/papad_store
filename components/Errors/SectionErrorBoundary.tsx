"use client";

import { unstable_catchError, type ErrorInfo } from "next/error";

function SectionFallback(
  props: { title: string; description?: string },
  { error, unstable_retry }: ErrorInfo,
) {
  return (
    <div className="mx-auto my-4 w-full max-w-7xl px-4 md:px-8">
      <div className="rounded-2xl border border-amber-200 bg-amber-50/70 px-4 py-6 text-center">
        <p className="text-sm font-semibold text-stone-800">
          {props.title} could not be loaded
        </p>
        <p className="mt-1 text-xs text-stone-500">
          {props.description ?? "This part of the page failed to render."}
        </p>
        {process.env.NODE_ENV !== "production" && error?.message && (
          <p className="mt-2 font-mono text-[10px] text-stone-400">
            {error.message}
          </p>
        )}
        <button
          type="button"
          onClick={() => unstable_retry()}
          className="mt-3 rounded-lg bg-stone-900 px-4 py-2 text-xs font-bold text-white transition-colors hover:bg-stone-800"
        >
          Try again
        </button>
      </div>
    </div>
  );
}

/**
 * Wraps any part of the tree in a client error boundary.
 * Usage: <SectionErrorBoundary title="Bestsellers">{...}</SectionErrorBoundary>
 */
const SectionErrorBoundary = unstable_catchError(SectionFallback);

export default SectionErrorBoundary;
