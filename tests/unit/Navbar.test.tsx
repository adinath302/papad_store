import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor, fireEvent } from "@testing-library/react";
import Navbar from "@/components/Navbar/Navbar";
import { __resetNavigation } from "next/navigation";

vi.mock("@/lib/cart-context", () => ({
  useCartCount: () => 3,
}));

const jsonFetch = (body: unknown) =>
  vi.fn(async () => new Response(JSON.stringify(body), { status: 200 }));

beforeEach(() => {
  __resetNavigation();
  document.cookie = "isLoggedIn=; Max-Age=0; path=/";
  sessionStorage.clear();
});

describe("Navbar", () => {
  it("renders the primary navigation links", () => {
    render(<Navbar />);
    expect(screen.getByRole("link", { name: "Home" })).toHaveAttribute("href", "/");
    expect(screen.getAllByRole("link", { name: "Products" })[0]).toHaveAttribute(
      "href",
      "/products",
    );
    expect(screen.getAllByRole("link", { name: "About Us" })[0]).toBeInTheDocument();
  });

  it("shows the cart count badge", () => {
    render(<Navbar />);
    expect(screen.getByRole("button", { name: "Open cart" })).toHaveTextContent("3");
  });

  it("shows a sign-in link when the user is logged out", () => {
    render(<Navbar />);
    expect(screen.getAllByRole("link", { name: "Sign In" })[0]).toHaveAttribute(
      "href",
      "/login",
    );
    expect(screen.queryByRole("link", { name: "Admin" })).not.toBeInTheDocument();
  });

  it("clears the cached admin flag on the logged-out path", () => {
    sessionStorage.setItem("nav_auth", JSON.stringify({ isAdmin: true }));
    render(<Navbar />);
    expect(sessionStorage.getItem("nav_auth")).toBeNull();
  });

  it("calls onCartToggle when the cart button is clicked", () => {
    const onCartToggle = vi.fn();
    render(<Navbar onCartToggle={onCartToggle} />);
    fireEvent.click(screen.getByRole("button", { name: "Open cart" }));
    expect(onCartToggle).toHaveBeenCalledTimes(1);
  });

  it("shows the account link and admin link for a signed-in admin", async () => {
    document.cookie = "isLoggedIn=true; path=/";
    vi.stubGlobal(
      "fetch",
      jsonFetch({ user: { id: "u1", name: "Owner", isAdmin: true, isOwner: true } }),
    );

    render(<Navbar />);

    await waitFor(() => {
      expect(screen.getAllByRole("link", { name: /My Account/i }).length).toBeGreaterThan(0);
    });
    expect(screen.getAllByRole("link", { name: "Admin" }).length).toBeGreaterThan(0);
    expect(sessionStorage.getItem("nav_auth")).toContain('"isAdmin":true');
  });

  it("stays signed out when /api/auth/me returns no user", async () => {
    document.cookie = "isLoggedIn=true; path=/";
    sessionStorage.setItem("nav_auth", JSON.stringify({ isAdmin: true }));
    vi.stubGlobal("fetch", jsonFetch({ user: null }));

    render(<Navbar />);

    await waitFor(() => {
      expect(sessionStorage.getItem("nav_auth")).toBeNull();
    });
    expect(screen.queryByRole("link", { name: "Admin" })).not.toBeInTheDocument();
    expect(screen.getAllByRole("link", { name: "Sign In" }).length).toBeGreaterThan(0);
  });

  it("opens the mobile drawer from the menu toggle", () => {
    render(<Navbar />);
    fireEvent.click(screen.getByRole("button", { name: "Toggle menu" }));
    // Mobile drawer repeats the links plus the auth actions.
    expect(screen.getAllByRole("link", { name: "Products" })).toHaveLength(2);
  });

  it("does not throw when the auth request rejects", async () => {
    document.cookie = "isLoggedIn=true; path=/";
    vi.stubGlobal("fetch", vi.fn(async () => Promise.reject(new Error("offline"))));

    expect(() => render(<Navbar />)).not.toThrow();
    await waitFor(() => expect(screen.getAllByRole("link", { name: "Sign In" }).length).toBeGreaterThan(0));
  });
});
