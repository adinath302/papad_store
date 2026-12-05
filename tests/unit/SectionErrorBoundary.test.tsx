import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";

// The real `unstable_catchError` is provided by the Next.js runtime, so the
// boundary is stubbed with a pass-through component to verify the wiring.
const catchErrorArgs: unknown[] = [];

vi.mock("next/error", () => ({
  unstable_catchError: (fallback: unknown) => {
    catchErrorArgs.push(fallback);
    return function BoundaryStub({ children }: { children: React.ReactNode }) {
      return <div data-testid="section-boundary">{children}</div>;
    };
  },
}));

const { default: SectionErrorBoundary } = await import(
  "@/components/Errors/SectionErrorBoundary"
);

describe("SectionErrorBoundary", () => {
  it("registers a fallback component with the Next error handler", () => {
    render(
      <SectionErrorBoundary title="Bestsellers">
        <p>section content</p>
      </SectionErrorBoundary>,
    );
    expect(catchErrorArgs.length).toBe(1);
    expect(typeof catchErrorArgs[0]).toBe("function");
  });

  it("renders its children inside the boundary", () => {
    render(
      <SectionErrorBoundary title="Bestsellers">
        <p>section content</p>
      </SectionErrorBoundary>,
    );
    expect(screen.getByTestId("section-boundary")).toBeInTheDocument();
    expect(screen.getByText("section content")).toBeInTheDocument();
  });
});
