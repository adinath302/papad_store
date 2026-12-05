import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import CombosSection from "@/components/Home/CombosSection";

describe("CombosSection", () => {
  it("renders the section heading and all four combos", () => {
    render(<CombosSection />);
    expect(screen.getByRole("heading", { name: "Ready-to-Buy Combos" })).toBeInTheDocument();
    for (const name of [
      "Family Feast Combo",
      "Starter Taster Pack",
      "Festive Celebration Box",
      "Spice Lover's Bundle",
    ]) {
      expect(screen.getByRole("heading", { name })).toBeInTheDocument();
    }
  });

  it("renders prices with the struck-through original", () => {
    render(<CombosSection />);
    expect(screen.getByText("₹449")).toBeInTheDocument();
    expect(screen.getByText("₹699")).toBeInTheDocument();
  });

  it("calculates the discount percentage for each combo", () => {
    render(<CombosSection />);
    expect(screen.getByText("-36%")).toBeInTheDocument();
    expect(screen.getAllByText("-33%").length).toBe(3);
  });

  it("links each combo to the products page", () => {
    render(<CombosSection />);
    const shopLinks = screen.getAllByRole("link", { name: /Shop Combo/i });
    expect(shopLinks).toHaveLength(4);
    shopLinks.forEach((link) => expect(link).toHaveAttribute("href", "/products"));
  });

  it("renders the combo tags", () => {
    render(<CombosSection />);
    for (const tag of ["Best Value", "New", "Limited", "Popular"]) {
      expect(screen.getByText(tag)).toBeInTheDocument();
    }
  });
});
