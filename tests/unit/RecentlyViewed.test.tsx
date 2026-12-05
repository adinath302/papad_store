import { describe, it, expect, beforeEach, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import RecentlyViewed from "@/components/RecentlyViewed";

const STORAGE_KEY = "papad_recently_viewed";

const items = [
  { id: "p1", name: "Moong Special", image: "/m.jpg", price: 120 },
  { id: "p2", name: "Masala Punch", image: "/mp.jpg", price: 150 },
];

const serverPayload = [
  {
    product: {
      id: "p9",
      name: "Server Product",
      image: null,
      productvariant: [{ price: 300 }, { price: 250 }],
    },
  },
  {
    product: {
      id: "p10",
      name: "Server Product Two",
      image: null,
      productvariant: [{ price: 100 }],
    },
  },
];

beforeEach(() => {
  document.cookie = "isLoggedIn=; Max-Age=0; path=/";
  localStorage.clear();
});

describe("RecentlyViewed", () => {
  it("renders nothing when fewer than two products were viewed", async () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify([items[0]]));
    const { container } = render(<RecentlyViewed />);
    await waitFor(() => {
      expect(container.querySelector("section")).toBeNull();
    });
  });

  it("renders nothing when storage is empty", () => {
    const { container } = render(<RecentlyViewed />);
    expect(container.querySelector("section")).toBeNull();
  });

  it("renders the guest history from localStorage", async () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
    render(<RecentlyViewed />);

    expect(await screen.findByText("Recently Viewed")).toBeInTheDocument();
    expect(screen.getByText("Moong Special")).toBeInTheDocument();
    expect(screen.getByText("Masala Punch")).toBeInTheDocument();
    expect(screen.getByText("₹120")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Moong Special/ })).toHaveAttribute(
      "href",
      "/products/p1",
    );
  });

  it("loads the server history for signed-in users using the cheapest variant", async () => {
    document.cookie = "isLoggedIn=true; path=/";
    localStorage.setItem(STORAGE_KEY, JSON.stringify([]));
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string) => {
        if (String(url).includes("/api/csrf")) {
          return new Response(JSON.stringify({ token: "test-csrf" }), { status: 200 });
        }
        return new Response(JSON.stringify(serverPayload), { status: 200 });
      }),
    );

    render(<RecentlyViewed />);

    expect(await screen.findByText("Server Product")).toBeInTheDocument();
    expect(screen.getByText("₹250")).toBeInTheDocument();
  });

  it("survives corrupt storage", () => {
    localStorage.setItem(STORAGE_KEY, "{not json");
    expect(() => render(<RecentlyViewed />)).not.toThrow();
  });
});
