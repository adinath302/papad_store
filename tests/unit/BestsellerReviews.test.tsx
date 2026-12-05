import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import BestsellerReviews from "@/components/Home/BestsellerReviews";

const reviews = [
  {
    id: "r1",
    name: "Asha",
    rating: 5,
    comment: "Perfect crunch",
    createdAt: new Date(0).toISOString(),
    product: { name: "Moong Special" },
  },
  {
    id: "r2",
    name: "Ravi",
    rating: 3,
    comment: "Nicely spiced",
    createdAt: new Date(0).toISOString(),
    product: { name: "Masala Punch" },
  },
];

describe("BestsellerReviews", () => {
  it("renders nothing when there are no reviews", () => {
    const { container } = render(<BestsellerReviews reviews={[]} />);
    expect(container).toBeEmptyDOMElement();
  });

  it("renders the featured reviews label", () => {
    render(<BestsellerReviews reviews={reviews} />);
    expect(screen.getByText("Featured Reviews")).toBeInTheDocument();
  });

  it("renders each review with its author and product", () => {
    render(<BestsellerReviews reviews={reviews} />);
    expect(screen.getByText(/Perfect crunch/)).toBeInTheDocument();
    expect(screen.getByText("Asha")).toBeInTheDocument();
    expect(screen.getByText("on Moong Special")).toBeInTheDocument();
    expect(screen.getByText(/Nicely spiced/)).toBeInTheDocument();
  });

  it("renders five stars per review, filling the rated ones", () => {
    const { container } = render(<BestsellerReviews reviews={reviews} />);
    expect(container.querySelectorAll("svg")).toHaveLength(10);
    expect(container.querySelectorAll(".fill-amber-500")).toHaveLength(8);
  });
});
