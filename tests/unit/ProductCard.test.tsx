import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import ProductCard from "@/components/Products/ProductCard";
import { ToastProvider } from "@/components/Toast/ToastProvider";
import { getGuestCart } from "@/lib/guest-cart";

const baseProduct = {
  id: "p1",
  name: "Moong Special",
  nameMarathi: "मूंग पापड",
  image: "/moong.jpg",
  stock: 10,
  reviewCount: 4,
  ratingAvg: 4.5,
  productvariant: [
    { id: "v1", label: "250g", price: 120 },
    { id: "v2", label: "500g", price: 220 },
  ],
};

function renderCard(product: unknown = baseProduct, wishlisted = false) {
  return render(
    <ToastProvider>
      <ProductCard product={product} wishlisted={wishlisted} />
    </ToastProvider>,
  );
}

beforeEach(() => {
  document.cookie = "isLoggedIn=; Max-Age=0; path=/";
  localStorage.clear();
});

describe("ProductCard", () => {
  it("renders the product name, marathi name and first variant price", () => {
    renderCard();
    expect(screen.getByRole("heading", { name: "Moong Special" })).toBeInTheDocument();
    expect(screen.getByText("मूंग पापड")).toBeInTheDocument();
    expect(screen.getByText("₹120")).toBeInTheDocument();
    expect(screen.getByText(/4.5 \(4\)/)).toBeInTheDocument();
  });

  it("links the title and image to the product page", () => {
    renderCard();
    expect(screen.getByRole("link", { name: "Moong Special" })).toHaveAttribute(
      "href",
      "/products/p1",
    );
  });

  it("switches the price when another variant is chosen", () => {
    renderCard();
    fireEvent.click(screen.getByRole("button", { name: "500g" }));
    expect(screen.getByText("₹220")).toBeInTheDocument();
  });

  it("increases and decreases the quantity", () => {
    const { container } = renderCard();
    const quantity = () => container.querySelector(".w-8.text-center") as HTMLElement;

    fireEvent.click(screen.getByRole("button", { name: "Increase quantity" }));
    expect(quantity()).toHaveTextContent("2");

    fireEvent.click(screen.getByRole("button", { name: "Decrease quantity" }));
    expect(quantity()).toHaveTextContent("1");
  });

  it("never drops the quantity below one", () => {
    const { container } = renderCard();
    fireEvent.click(screen.getByRole("button", { name: "Decrease quantity" }));
    expect(container.querySelector(".w-8.text-center")).toHaveTextContent("1");
  });

  it("adds to the guest cart and shows a toast", async () => {
    renderCard();
    fireEvent.click(screen.getByRole("button", { name: "Add to Cart" }));

    await waitFor(() => {
      expect(screen.getByText("1x Moong Special added to cart!")).toBeInTheDocument();
    });
    expect(getGuestCart()).toHaveLength(1);
    expect(getGuestCart()[0]).toMatchObject({
      productId: "p1",
      variantId: "v1",
      quantity: 1,
      price: 120,
    });
  });

  it("shows the out-of-stock overlay and disables the button", () => {
    renderCard({ ...baseProduct, stock: 0 });
    expect(screen.getAllByText("Out of Stock").length).toBeGreaterThan(0);
    expect(screen.getByRole("button", { name: "Out of Stock" })).toBeDisabled();
  });

  it("offers a wishlist button that toggles for guests", async () => {
    renderCard();
    // The heart is the first icon-only button in the card.
    fireEvent.click(screen.getAllByRole("button")[0]);
    await waitFor(() => {
      expect(screen.getByText("Added to wishlist")).toBeInTheDocument();
    });
  });

  it("renders the wishlisted heart as filled", () => {
    const { container } = renderCard(baseProduct, true);
    expect(container.querySelector(".fill-red-500")).toBeInTheDocument();
  });

  it("uses the fallback image when the product has none", () => {
    renderCard({ ...baseProduct, image: null });
    expect(screen.getAllByRole("img")[0]).toHaveAttribute("src", "/use_everywhere.jpg");
  });

  it("shows a minimal price list for variant-less products", () => {
    renderCard({ ...baseProduct, productvariant: [], reviewCount: 0 });
    expect(screen.getByText("₹0")).toBeInTheDocument();
  });
});
