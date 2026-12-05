import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen, fireEvent, act } from "@testing-library/react";
import ReviewsSection from "@/components/Home/ReviewsSection";

const reviews = [
  {
    id: "r1",
    name: "Asha",
    rating: 5,
    comment: "Best papads I have ever had",
    createdAt: new Date(0).toISOString(),
    product: { name: "Moong Special" },
  },
  {
    id: "r2",
    name: "Ravi",
    rating: 4,
    comment: "Crisp and perfectly spiced",
    createdAt: new Date(0).toISOString(),
    product: { name: "Masala Punch" },
  },
];

afterEach(() => {
  vi.useRealTimers();
});

describe("ReviewsSection", () => {
  it("renders nothing without reviews", () => {
    const { container } = render(<ReviewsSection reviews={[]} />);
    expect(container).toBeEmptyDOMElement();
  });

  it("renders the first review with its author and product", () => {
    render(<ReviewsSection reviews={reviews} />);
    expect(screen.getByText(/Best papads I have ever had/)).toBeInTheDocument();
    expect(screen.getByText("Asha")).toBeInTheDocument();
    expect(screen.getByText(/Moong Special/)).toBeInTheDocument();
  });

  it("moves to the next review with the arrow", () => {
    render(<ReviewsSection reviews={reviews} />);
    fireEvent.click(screen.getByRole("button", { name: "Next review" }));

    expect(screen.getByText(/Crisp and perfectly spiced/)).toBeInTheDocument();
    expect(screen.getByText("Ravi")).toBeInTheDocument();
  });

  it("wraps to the last review from the previous arrow", () => {
    render(<ReviewsSection reviews={reviews} />);
    fireEvent.click(screen.getByRole("button", { name: "Previous review" }));

    expect(screen.getByText(/Crisp and perfectly spiced/)).toBeInTheDocument();
  });

  it("jumps to a review through its dot", () => {
    render(<ReviewsSection reviews={reviews} />);
    fireEvent.click(screen.getByRole("button", { name: "Go to review 2" }));

    expect(screen.getByText("Ravi")).toBeInTheDocument();
  });

  it("auto-advances after five seconds and pauses on hover", () => {
    vi.useFakeTimers();
    const { container } = render(<ReviewsSection reviews={reviews} />);

    act(() => {
      vi.advanceTimersByTime(5100);
    });
    expect(screen.getByText("Ravi")).toBeInTheDocument();

    const region = container.querySelector(".relative.max-w-3xl") as HTMLElement;
    fireEvent.mouseEnter(region);
    act(() => {
      vi.advanceTimersByTime(5100);
    });
    expect(screen.getByText("Ravi")).toBeInTheDocument();
  });

  it("formats the review date when present", () => {
    render(
      <ReviewsSection
        reviews={[{ ...reviews[0], createdAt: "2026-01-15T00:00:00.000Z" }]}
      />,
    );
    expect(screen.getByText(/2026/)).toBeInTheDocument();
  });
});
