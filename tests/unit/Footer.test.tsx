import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import Footer from "@/components/Footer/Footer";

describe("Footer", () => {
  it("renders the brand, tagline and current year", () => {
    render(<Footer />);
    expect(screen.getAllByText("Shivshambho").length).toBeGreaterThan(0);
    expect(screen.getByText(/Crafted with tradition/i)).toBeInTheDocument();
    expect(
      screen.getByText(new RegExp(`© ${new Date().getFullYear()} Shivshambho`)),
    ).toBeInTheDocument();
  });

  it("renders the trust badges", () => {
    render(<Footer />);
    expect(screen.getByText("Customer Support")).toBeInTheDocument();
    expect(screen.getByText("Pan-India Shipping")).toBeInTheDocument();
    expect(screen.getByText("Secure Payments")).toBeInTheDocument();
  });

  it("renders contact details", () => {
    render(<Footer />);
    expect(screen.getByText("+91 78229 01803")).toBeInTheDocument();
    expect(screen.getByText(/adinathgaware23072003@gmail.com/)).toBeInTheDocument();
    expect(screen.getByText(/sangamner road/i)).toBeInTheDocument();
  });

  it("links to the policy pages", () => {
    render(<Footer />);
    expect(screen.getAllByRole("link", { name: "Privacy Policy" })[0]).toHaveAttribute(
      "href",
      "/privacy",
    );
    expect(screen.getAllByRole("link", { name: "Returns Policy" })[0]).toHaveAttribute(
      "href",
      "/returns",
    );
    expect(screen.getAllByRole("link", { name: "Shipping Policy" })[0]).toHaveAttribute(
      "href",
      "/shipping-policy",
    );
  });

  it("renders the quick shop links", () => {
    render(<Footer />);
    expect(screen.getAllByRole("link", { name: "Shop All" })[0]).toHaveAttribute(
      "href",
      "/products",
    );
    expect(screen.getByRole("link", { name: "About Us" })).toHaveAttribute("href", "/about");
  });

  it("renders three social links", () => {
    const { container } = render(<Footer />);
    const socials = container.querySelectorAll('a[href="#"]');
    expect(socials).toHaveLength(3);
  });
});
