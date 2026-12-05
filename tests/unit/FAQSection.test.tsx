import { describe, it, expect } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import FAQSection from "@/components/Home/FAQSection";

const FIRST_Q = "What makes your papads different from store-bought ones?";
const SECOND_Q = "How should I store papads after opening?";
const FIRST_A = /Our papads are handmade using traditional recipes/i;

describe("FAQSection", () => {
  it("renders the heading and every question", () => {
    render(<FAQSection />);
    expect(screen.getByRole("heading", { name: "Frequently Asked Questions" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: new RegExp(FIRST_Q) })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: new RegExp(SECOND_Q) })).toBeInTheDocument();
  });

  it("opens the first question by default", () => {
    render(<FAQSection />);
    expect(screen.getByText(FIRST_A)).toBeInTheDocument();
  });

  it("collapses the open question when clicked again", () => {
    render(<FAQSection />);
    const first = screen.getByRole("button", { name: new RegExp(FIRST_Q) });
    fireEvent.click(first);

    const panel = screen.getByText(FIRST_A).closest(".grid");
    expect(panel?.className).toContain("grid-rows-[0fr]");
  });

  it("switches the open answer when another question is clicked", () => {
    render(<FAQSection />);
    fireEvent.click(screen.getByRole("button", { name: new RegExp(SECOND_Q) }));

    expect(screen.getByText(/Keep them in an airtight container/i)).toBeInTheDocument();
    const firstPanel = screen.getByText(FIRST_A).closest(".grid");
    expect(firstPanel?.className).toContain("grid-rows-[0fr]");
  });
});
