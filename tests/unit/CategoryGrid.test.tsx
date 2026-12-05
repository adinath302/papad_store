import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import CategoryGrid from "@/components/Home/CategoryGrid";

const TITLES = [
  "Moong Special",
  "Masala Punch",
  "Garlic Infusion",
  "Urad Traditional",
  "Pickles & Chutney",
  "Spice Blends",
  "Festival Combos",
  "Snack Crunchies",
];

describe("CategoryGrid", () => {
  it("renders the heading", () => {
    render(<CategoryGrid />);
    expect(screen.getByRole("heading", { name: "Explore Our Range" })).toBeInTheDocument();
  });

  it("renders every category for mobile and desktop layouts", () => {
    render(<CategoryGrid />);
    for (const title of TITLES) {
      expect(screen.getAllByText(title)).toHaveLength(2);
    }
  });

  it("renders every category image", () => {
    render(<CategoryGrid />);
    for (const title of TITLES) {
      expect(screen.getAllByRole("img", { name: title })).toHaveLength(2);
    }
  });

  it("links every category to the products page", () => {
    render(<CategoryGrid />);
    const links = screen.getAllByRole("link");
    expect(links).toHaveLength(16);
    links.forEach((link) => expect(link).toHaveAttribute("href", "/products"));
  });
});
