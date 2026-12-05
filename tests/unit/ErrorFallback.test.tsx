import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import ErrorFallback from "@/components/Errors/ErrorFallback";

describe("ErrorFallback", () => {
  it("renders the default copy", () => {
    render(<ErrorFallback />);
    expect(screen.getByRole("heading", { name: "Something went wrong" })).toBeInTheDocument();
    expect(
      screen.getByText(/We hit an unexpected error/i),
    ).toBeInTheDocument();
  });

  it("renders a custom title, description and home link label", () => {
    render(
      <ErrorFallback
        title="Sign in is unavailable"
        description="Please try again."
        homeHref="/login"
        homeLabel="Reload sign in"
      />,
    );
    expect(screen.getByRole("heading", { name: "Sign in is unavailable" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Reload sign in" })).toHaveAttribute("href", "/login");
  });

  it("calls onRetry from the retry button", () => {
    const onRetry = vi.fn();
    render(<ErrorFallback onRetry={onRetry} />);
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it("omits the retry button when no handler is given", () => {
    render(<ErrorFallback />);
    expect(screen.queryByRole("button", { name: "Try again" })).not.toBeInTheDocument();
  });

  it("shows the error digest when present", () => {
    render(<ErrorFallback error={Object.assign(new Error("boom"), { digest: "abc123" })} />);
    expect(screen.getByText(/Ref: abc123/)).toBeInTheDocument();
  });

  it("renders the compact variant with its own retry button", () => {
    const onRetry = vi.fn();
    render(<ErrorFallback compact title="Section failed" onRetry={onRetry} />);
    expect(screen.getByText("Section failed")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it("logs the error to the console", () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    render(<ErrorFallback error={new Error("logged error")} />);
    expect(spy).toHaveBeenCalled();
  });
});
