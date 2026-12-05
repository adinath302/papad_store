import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import TrustMarquee from "@/components/Home/TrustMarquee";

describe("TrustMarquee", () => {
  it("renders the four base badges", () => {
    render(<TrustMarquee />);
    expect(screen.getAllByText("Ships Across India").length).toBeGreaterThan(0);
    expect(screen.getAllByText("100% Natural Ingredients").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Traditional Recipes").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Quality Sealed Packaging").length).toBeGreaterThan(0);
  });

  it("triples the badge list for the seamless loop", () => {
    render(<TrustMarquee />);
    expect(screen.getAllByText("Ships Across India")).toHaveLength(3);
  });

  it("adds a happy-customers badge when a count is provided", () => {
    render(<TrustMarquee customerCount={1250} />);
    expect(screen.getAllByText("1250+ Happy Customers")).toHaveLength(3);
  });

  it("omits the customers badge for a zero count", () => {
    render(<TrustMarquee customerCount={0} />);
    expect(screen.queryByText(/Happy Customers/)).not.toBeInTheDocument();
  });
});
