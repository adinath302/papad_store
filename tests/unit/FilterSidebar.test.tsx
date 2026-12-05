import { describe, it, expect, beforeEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import FilterSidebar from "@/components/Products/FilterSidebar";
import { routerPush, __resetNavigation } from "next/navigation";

beforeEach(() => {
  __resetNavigation();
});

describe("FilterSidebar", () => {
  it("renders the availability and category groups", () => {
    render(<FilterSidebar />);
    expect(screen.getByText("Availability")).toBeInTheDocument();
    expect(screen.getByText("Category")).toBeInTheDocument();
    expect(screen.getByLabelText(/In stock only/i)).toBeInTheDocument();
    expect(screen.getByRole("radio", { name: "All" })).toBeInTheDocument();
    expect(screen.getByRole("radio", { name: "By Weight" })).toBeInTheDocument();
    expect(screen.getByRole("radio", { name: "By Pieces" })).toBeInTheDocument();
  });

  it("checks the selected category", () => {
    render(<FilterSidebar selectedCategory="weight" />);
    expect(screen.getByRole("radio", { name: "By Weight" })).toBeChecked();
    expect(screen.getByRole("radio", { name: "All" })).not.toBeChecked();
  });

  it("checks the in-stock toggle when active", () => {
    render(<FilterSidebar inStock />);
    expect(screen.getByLabelText(/In stock only/i)).toBeChecked();
  });

  it("navigates with the chosen category and keeps other filters", () => {
    render(<FilterSidebar search="moong" sort="price_asc" />);
    fireEvent.click(screen.getByRole("radio", { name: "By Pieces" }));
    expect(routerPush).toHaveBeenCalledWith(
      "/products?search=moong&sort=price_asc&category=pieces",
    );
  });

  it("removes the category when choosing All", () => {
    render(<FilterSidebar selectedCategory="weight" />);
    fireEvent.click(screen.getByRole("radio", { name: "All" }));
    expect(routerPush).toHaveBeenCalledWith("/products");
  });

  it("adds the inStock flag when the checkbox is ticked", () => {
    render(<FilterSidebar selectedCategory={undefined} />);
    fireEvent.click(screen.getByLabelText(/In stock only/i));
    expect(routerPush).toHaveBeenCalledWith("/products?inStock=true");
  });
});
