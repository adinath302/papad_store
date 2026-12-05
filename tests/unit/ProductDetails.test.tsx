import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import ProductDetails from "@/components/Products/ProductDetails";
import { ToastProvider } from "@/components/Toast/ToastProvider";
import { getGuestCart } from "@/lib/guest-cart";

const product = {
  id: "p1",
  name: "Moong Special",
  nameMarathi: "मूंग पापड",
  image: "/m.jpg",
  stock: 3,
  description: "Crisp hand-made papads",
  productvariant: [
    { id: "v1", label: "250g", price: 120 },
    { id: "v2", label: "500g", price: 220 },
  ],
  productimage: [],
};

const related = [
  {
    id: "p2",
    name: "Masala Punch",
    image: "/mp.jpg",
    productvariant: [{ price: 150 }],
  },
];

function renderDetails(overrides: Record<string, unknown> = {}) {
  return render(
    <ToastProvider>
      <ProductDetails product={{ ...product, ...overrides }} relatedProducts={related} />
    </ToastProvider>,
  );
}

beforeEach(() => {
  document.cookie = "isLoggedIn=; Max-Age=0; path=/";
  localStorage.clear();
});

describe("ProductDetails", () => {
  it("renders the name, marathi name and description", () => {
    renderDetails();
    expect(screen.getByRole("heading", { name: "Moong Special" })).toBeInTheDocument();
    expect(screen.getByText("मूंग पापड")).toBeInTheDocument();
    expect(screen.getByText("Crisp hand-made papads")).toBeInTheDocument();
  });

  it("shows the price of the selected variant and the low-stock note", () => {
    const { container } = renderDetails();
    expect(container.querySelector(".text-4xl")).toHaveTextContent("₹120");
    expect(screen.getByText("Only 3 left")).toBeInTheDocument();
  });

  it("updates the price when another variant is chosen", () => {
    const { container } = renderDetails();
    fireEvent.click(screen.getByRole("button", { name: /500g/ }));
    expect(container.querySelector(".text-4xl")).toHaveTextContent("₹220");
  });

  it("increases the quantity but never below one", () => {
    const { container } = renderDetails();
    const quantity = () => container.querySelector(".w-12") as HTMLElement;

    fireEvent.click(screen.getByRole("button", { name: "Decrease quantity" }));
    expect(quantity()).toHaveTextContent("1");

    fireEvent.click(screen.getByRole("button", { name: "Increase quantity" }));
    expect(quantity()).toHaveTextContent("2");
  });

  it("adds to the guest cart with the selected variant", async () => {
    renderDetails();
    fireEvent.click(screen.getByRole("button", { name: /Add to Cart/i }));

    await waitFor(() => {
      expect(screen.getByText("Added to Cart")).toBeInTheDocument();
    });
    expect(getGuestCart()[0]).toMatchObject({ productId: "p1", variantId: "v1", price: 120 });
  });

  it("shows the out-of-stock state and disables buying", () => {
    renderDetails({ stock: 0 });
    expect(screen.getAllByText("Out of Stock").length).toBeGreaterThan(0);
    expect(screen.getByRole("button", { name: "Out of Stock" })).toBeDisabled();
  });

  it("shows 'In stock' when there is plenty", () => {
    renderDetails({ stock: 42 });
    expect(screen.getByText("In stock")).toBeInTheDocument();
  });

  it("renders related products", () => {
    renderDetails();
    expect(screen.getByRole("heading", { name: "Related Products" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Masala Punch" })).toBeInTheDocument();
    expect(screen.getByText("₹150")).toBeInTheDocument();
  });

  it("records the product in guest history", () => {
    renderDetails();
    const viewed = JSON.parse(localStorage.getItem("papad_recently_viewed") || "[]");
    expect(viewed[0]).toMatchObject({ id: "p1", name: "Moong Special", price: 120 });
  });

  it("renders breadcrumb links", () => {
    renderDetails();
    expect(screen.getByRole("link", { name: "Home" })).toHaveAttribute("href", "/");
    expect(screen.getByRole("link", { name: "Products" })).toHaveAttribute(
      "href",
      "/products",
    );
  });
});
