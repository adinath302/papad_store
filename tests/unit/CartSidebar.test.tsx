import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import CartSidebar from "@/components/Cart/CartSidebar";
import { ToastProvider } from "@/components/Toast/ToastProvider";
import { routerPush, __resetNavigation } from "next/navigation";

const guestCart = (price: number, quantity = 1) => [
  {
    productId: "p1",
    variantId: "v1",
    name: "Moong Special",
    image: null,
    quantity,
    price,
  },
];

function renderSidebar(isOpen = true, onClose = vi.fn()) {
  const utils = render(
    <ToastProvider>
      <CartSidebar isOpen={isOpen} onClose={onClose} />
    </ToastProvider>,
  );
  return { ...utils, onClose };
}

beforeEach(() => {
  __resetNavigation();
  localStorage.clear();
  document.cookie = "isLoggedIn=; Max-Age=0; path=/";
});

describe("CartSidebar", () => {
  it("renders nothing while closed", () => {
    renderSidebar(false);
    expect(screen.queryByText("Your Basket")).not.toBeInTheDocument();
  });

  it("shows the empty basket state", async () => {
    renderSidebar();
    expect(await screen.findByText("Your basket is empty")).toBeInTheDocument();
  });

  it("lists the guest cart items with a subtotal", async () => {
    localStorage.setItem("papad_guest_cart", JSON.stringify(guestCart(120, 2)));
    const { container } = renderSidebar();

    expect(await screen.findByText("Moong Special")).toBeInTheDocument();
    expect(container.querySelector(".text-2xl.font-serif")).toHaveTextContent("₹240");
    expect(screen.getByText("Your Basket")).toBeInTheDocument();
  });

  it("prompts for the remaining amount before free shipping", async () => {
    localStorage.setItem("papad_guest_cart", JSON.stringify(guestCart(100)));
    renderSidebar();

    expect(await screen.findByText("Add ₹499 more for free shipping")).toBeInTheDocument();
  });

  it("confirms free shipping above the threshold", async () => {
    localStorage.setItem("papad_guest_cart", JSON.stringify(guestCart(300, 2)));
    renderSidebar();

    expect(await screen.findByText("Free shipping applied!")).toBeInTheDocument();
  });

  it("closes and routes to checkout", async () => {
    localStorage.setItem("papad_guest_cart", JSON.stringify(guestCart(200)));
    const { onClose } = renderSidebar();

    const checkout = await screen.findByRole("button", { name: /Proceed to Checkout/i });
    fireEvent.click(checkout);

    expect(onClose).toHaveBeenCalled();
    expect(routerPush).toHaveBeenCalledWith("/checkout");
  });

  it("routes to the products page from the empty state", async () => {
    const { onClose } = renderSidebar();
    fireEvent.click(await screen.findByText("Continue Shopping"));

    expect(onClose).toHaveBeenCalled();
    expect(routerPush).toHaveBeenCalledWith("/products");
  });

  it("closes from the header button", async () => {
    const { onClose } = renderSidebar();
    await screen.findByText("Your Basket");

    const buttons = screen.getAllByRole("button");
    fireEvent.click(buttons[0]);

    expect(onClose).toHaveBeenCalled();
  });
});
