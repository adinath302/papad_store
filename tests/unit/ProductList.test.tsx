import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import ProductList from "@/components/Products/ProductList";
import { ToastProvider } from "@/components/Toast/ToastProvider";
import { routerPush, __resetNavigation } from "next/navigation";

const product = (id: string, name: string) => ({
  id,
  name,
  image: "/p.jpg",
  stock: 5,
  reviewCount: 0,
  ratingAvg: 0,
  productvariant: [{ id: `${id}-v`, label: "250g", price: 100 }],
});

function renderList(props: Partial<React.ComponentProps<typeof ProductList>> = {}) {
  const defaults = {
    products: [product("p1", "Moong Special"), product("p2", "Masala Punch")],
    totalCount: 2,
    currentPage: 1,
    perPage: 12,
  };
  return render(
    <ToastProvider>
      <ProductList {...defaults} {...props} />
    </ToastProvider>,
  );
}

beforeEach(() => {
  __resetNavigation();
  document.cookie = "isLoggedIn=; Max-Age=0; path=/";
});

describe("ProductList", () => {
  it("renders a card per product", () => {
    renderList();
    expect(screen.getByRole("heading", { name: "Moong Special" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Masala Punch" })).toBeInTheDocument();
  });

  it("shows the empty state when there are no products", () => {
    renderList({ products: [], totalCount: 0 });
    expect(screen.getByText("No products found.")).toBeInTheDocument();
  });

  it("hides pagination for a single page", () => {
    renderList();
    expect(screen.queryByRole("button", { name: "Next" })).not.toBeInTheDocument();
  });

  it("renders pagination controls and disables previous on the first page", () => {
    renderList({ totalCount: 48, perPage: 12, currentPage: 1 });
    expect(screen.getByRole("button", { name: "Previous" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Next" })).toBeEnabled();
    expect(screen.getByRole("button", { name: "1" })).toBeInTheDocument();
  });

  it("navigates to the next page with the current filters preserved", () => {
    renderList({
      totalCount: 48,
      perPage: 12,
      currentPage: 2,
      search: "moong",
      category: "weight",
      inStock: true,
    });

    fireEvent.click(screen.getByRole("button", { name: "Next" }));

    expect(routerPush).toHaveBeenCalledWith(
      "/products?search=moong&category=weight&inStock=true&page=3",
    );
  });

  it("omits the page param when returning to the first page", () => {
    renderList({ totalCount: 48, perPage: 12, currentPage: 2 });
    fireEvent.click(screen.getByRole("button", { name: "Previous" }));
    expect(routerPush).toHaveBeenCalledWith("/products");
  });

  it("marks guest wishlist items on their cards", async () => {
    localStorage.setItem("papad_guest_wishlist", JSON.stringify(["p1"]));
    const { container } = renderList();
    await waitFor(() => {
      expect(container.querySelectorAll(".fill-red-500")).toHaveLength(1);
    });
  });
});
