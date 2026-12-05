import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import CartItem from "@/components/Cart/CartItem";
import { ToastProvider } from "@/components/Toast/ToastProvider";
import { getGuestCart, setGuestCart } from "@/lib/guest-cart";

const product = {
  id: "p1",
  name: "Moong Special",
  image: "/m.jpg",
  productvariant: [{ id: "v1", label: "250g", price: 120 }],
};

const guestItem = {
  id: "guest-p1-v1",
  variantId: "v1",
  product,
  quantity: 2,
};

const serverItem = {
  id: "ci1",
  variantId: "v1",
  product,
  quantity: 2,
};

function renderItem(item: typeof guestItem, onUpdate = vi.fn()) {
  render(
    <ToastProvider>
      <CartItem item={item} onUpdate={onUpdate} />
    </ToastProvider>,
  );
  return onUpdate;
}

beforeEach(() => {
  localStorage.clear();
  document.cookie = "isLoggedIn=; Max-Age=0; path=/";
});

describe("CartItem", () => {
  it("renders the product, variant and line total", () => {
    renderItem(guestItem);
    expect(screen.getByText("Moong Special")).toBeInTheDocument();
    expect(screen.getByText("250g")).toBeInTheDocument();
    expect(screen.getByText("₹240")).toBeInTheDocument();
  });

  it("increases the guest quantity in localStorage", () => {
    setGuestCart([
      {
        productId: "p1",
        variantId: "v1",
        name: "Moong Special",
        image: null,
        quantity: 2,
        price: 120,
      },
    ]);
    const onUpdate = renderItem(guestItem);

    fireEvent.click(screen.getByRole("button", { name: "Increase quantity" }));

    expect(getGuestCart()[0].quantity).toBe(3);
    expect(onUpdate).toHaveBeenCalled();
  });

  it("decreases the guest quantity in localStorage", () => {
    setGuestCart([
      {
        productId: "p1",
        variantId: "v1",
        name: "Moong Special",
        image: null,
        quantity: 2,
        price: 120,
      },
    ]);
    renderItem(guestItem);

    fireEvent.click(screen.getByRole("button", { name: "Decrease quantity" }));

    expect(getGuestCart()[0].quantity).toBe(1);
  });

  it("removes a guest item entirely", () => {
    setGuestCart([
      {
        productId: "p1",
        variantId: "v1",
        name: "Moong Special",
        image: null,
        quantity: 2,
        price: 120,
      },
    ]);
    renderItem(guestItem);

    fireEvent.click(screen.getByRole("button", { name: "Remove item" }));

    expect(getGuestCart()).toHaveLength(0);
  });

  it("patches the server cart for signed-in items", async () => {
    const fetchMock = vi.fn(async (url: string) => {
      if (String(url).includes("/api/csrf")) {
        return new Response(JSON.stringify({ token: "test-csrf" }), { status: 200 });
      }
      return new Response("{}", { status: 200 });
    });
    vi.stubGlobal("fetch", fetchMock);
    renderItem(serverItem);

    fireEvent.click(screen.getByRole("button", { name: "Increase quantity" }));

    await waitFor(() => expect(fetchMock).toHaveBeenCalled());
    const realCall = fetchMock.mock.calls.find(([u]) =>
      String(u).includes("/api/cart") && !String(u).includes("/api/csrf"),
    ) as unknown as [string, RequestInit];
    const [url, options] = realCall;
    expect(url).toBe("/api/cart");
    expect(options.method).toBe("PATCH");
    expect(JSON.parse(String(options.body))).toEqual({ id: "ci1", action: "increase" });
  });

  it("shows the server error toast when an update is rejected", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response(JSON.stringify({ error: "Only 2 left in stock" }), { status: 409 })),
    );
    renderItem(serverItem);

    fireEvent.click(screen.getByRole("button", { name: "Increase quantity" }));

    await waitFor(() => {
      expect(screen.getByText("Only 2 left in stock")).toBeInTheDocument();
    });
  });

  it("deletes a server item through the API", async () => {
    const fetchMock = vi.fn(async (url: string) => {
      if (String(url).includes("/api/csrf")) {
        return new Response(JSON.stringify({ token: "test-csrf" }), { status: 200 });
      }
      return new Response("{}", { status: 200 });
    });
    vi.stubGlobal("fetch", fetchMock);
    renderItem(serverItem);

    fireEvent.click(screen.getByRole("button", { name: "Remove item" }));

    await waitFor(() => expect(fetchMock).toHaveBeenCalled());
    const realCall = fetchMock.mock.calls.find(([u]) =>
      String(u).includes("/api/cart"),
    ) as unknown as [string, RequestInit];
    const [url, options] = realCall;
    expect(url).toBe("/api/cart?id=ci1");
    expect(options.method).toBe("DELETE");
  });
});
