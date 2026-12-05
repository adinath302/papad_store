import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen, fireEvent, act } from "@testing-library/react";
import PromoBar from "@/components/Home/PromoBar";

const FIRST = "FREE shipping on orders above ₹599";
const SECOND = "Handmade & sun-dried — authentic taste since 1984";

afterEach(() => {
  vi.useRealTimers();
});

describe("PromoBar", () => {
  it("renders the first promo after mount", () => {
    render(<PromoBar />);
    expect(screen.getByText(FIRST)).toBeInTheDocument();
  });

  it("stays hidden when it was dismissed in a previous visit", () => {
    localStorage.setItem("papap_promo_dismissed_test", "true");
    localStorage.setItem("papad_promo_dismissed", "true");
    const { container } = render(<PromoBar />);
    expect(container).toBeEmptyDOMElement();
  });

  it("persists dismissal to localStorage", () => {
    const { container } = render(<PromoBar />);
    fireEvent.click(screen.getByRole("button", { name: "Dismiss announcement" }));

    expect(localStorage.getItem("papad_promo_dismissed")).toBe("true");
    expect(container).toBeEmptyDOMElement();
  });

  it("rotates to the next promo every four seconds", () => {
    vi.useFakeTimers();
    render(<PromoBar />);
    expect(screen.getByText(FIRST)).toBeInTheDocument();

    act(() => {
      vi.advanceTimersByTime(4000);
    });

    expect(screen.getByText(SECOND)).toBeInTheDocument();
  });

  it("stops rotating after dismissal", () => {
    vi.useFakeTimers();
    render(<PromoBar />);
    fireEvent.click(screen.getByRole("button", { name: "Dismiss announcement" }));

    act(() => {
      vi.advanceTimersByTime(12000);
    });

    expect(screen.queryByText(FIRST)).not.toBeInTheDocument();
    expect(screen.queryByText(SECOND)).not.toBeInTheDocument();
  });
});
