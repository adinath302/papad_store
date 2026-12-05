import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import Navigation from "@/components/Navbar/Navigation";

describe("Navigation", () => {
  it("renders the home and products links", () => {
    render(<Navigation />);
    expect(screen.getByRole("link", { name: "Home" })).toHaveAttribute("href", "/");
    expect(screen.getByRole("link", { name: "Products" })).toHaveAttribute(
      "href",
      "/products",
    );
  });

  it("renders exactly two links", () => {
    render(<Navigation />);
    expect(screen.getAllByRole("link")).toHaveLength(2);
  });
});
