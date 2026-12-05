import { describe, it, expect, beforeEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import SortSelect from "@/components/Products/SortSelect";
import { routerPush, __resetNavigation } from "next/navigation";

beforeEach(() => {
  __resetNavigation();
});

describe("SortSelect", () => {
  it("renders the three sort options with the current one selected", () => {
    render(<SortSelect currentSort="price_asc" />);
    const select = screen.getByRole("combobox");
    expect(select).toHaveValue("price_asc");
    expect(screen.getByRole("option", { name: "Sort by: Featured" })).toBeInTheDocument();
    expect(screen.getByRole("option", { name: "Price: Low to High" })).toBeInTheDocument();
    expect(screen.getByRole("option", { name: "Price: High to Low" })).toBeInTheDocument();
  });

  it("navigates with the new sort value", () => {
    render(<SortSelect />);
    fireEvent.change(screen.getByRole("combobox"), { target: { value: "price_desc" } });
    expect(routerPush).toHaveBeenCalledWith("/products?sort=price_desc");
  });

  it("keeps the active search, category and stock filters", () => {
    render(<SortSelect search="moong" category="weight" inStock />);
    fireEvent.change(screen.getByRole("combobox"), { target: { value: "price_asc" } });

    expect(routerPush).toHaveBeenCalledWith(
      "/products?search=moong&category=weight&inStock=true&sort=price_asc",
    );
  });

  it("drops the sort param when returning to featured", () => {
    render(<SortSelect currentSort="price_asc" />);
    fireEvent.change(screen.getByRole("combobox"), { target: { value: "featured" } });
    expect(routerPush).toHaveBeenCalledWith("/products");
  });
});
