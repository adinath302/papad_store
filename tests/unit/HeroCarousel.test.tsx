import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen, fireEvent, act } from "@testing-library/react";
import HeroCarousel from "@/components/Home/HeroCarousel";

afterEach(() => {
  vi.useRealTimers();
});

describe("HeroCarousel", () => {
  it("shows the first slide content initially", () => {
    render(<HeroCarousel />);
    expect(screen.getByRole("heading", { name: "Authentic Taste" })).toBeInTheDocument();
    expect(screen.getByText("Handcrafted Papads")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Shop Papads" })).toHaveAttribute(
      "href",
      "/products",
    );
  });

  it("renders a slide dot per slide", () => {
    render(<HeroCarousel />);
    expect(screen.getAllByRole("button", { name: /Go to slide/ })).toHaveLength(3);
  });

  it("advances to the next slide after 5.5 seconds", () => {
    vi.useFakeTimers();
    render(<HeroCarousel />);

    act(() => {
      vi.advanceTimersByTime(5600);
    });

    expect(screen.getByRole("heading", { name: "Pure Ingredients" })).toBeInTheDocument();
  });

  it("jumps straight to a slide when its dot is clicked", () => {
    render(<HeroCarousel />);
    fireEvent.click(screen.getByRole("button", { name: "Go to slide 3" }));

    expect(
      screen.getByRole("heading", { name: "Made in Small Batches" }),
    ).toBeInTheDocument();
  });

  it("wraps back to the first slide after the last one", () => {
    vi.useFakeTimers();
    render(<HeroCarousel />);

    act(() => {
      vi.advanceTimersByTime(5600 * 3);
    });

    expect(screen.getByRole("heading", { name: "Authentic Taste" })).toBeInTheDocument();
  });
});
