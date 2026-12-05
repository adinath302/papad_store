import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import HeritageSection from "@/components/Home/HeritageSection";

describe("HeritageSection", () => {
  it("renders the heritage heading", () => {
    render(<HeritageSection />);
    expect(screen.getByRole("heading", { name: /The art of patient craft/i })).toBeInTheDocument();
  });

  it("renders every trust pillar", () => {
    render(<HeritageSection />);
    for (const title of [
      "Pan-India Delivery",
      "Since 1984",
      "Natural Ingredients",
      "Quality Sealed",
    ]) {
      expect(screen.getAllByText(title).length).toBeGreaterThan(0);
    }
  });

  it("renders the three process steps", () => {
    render(<HeritageSection />);
    expect(screen.getByRole("heading", { name: "Hand-Selected Ingredients" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Sun-Drying Tradition" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Careful Packaging" })).toBeInTheDocument();
    expect(screen.getByText("01")).toBeInTheDocument();
    expect(screen.getByText("03")).toBeInTheDocument();
  });

  it("renders the heritage image with alt text", () => {
    render(<HeritageSection />);
    expect(screen.getByRole("img", { name: "Traditional papad making" })).toBeInTheDocument();
  });
});
