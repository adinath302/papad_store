import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import PapadExplorer from "@/components/Home/PapadExplorer";

describe("PapadExplorer", () => {
  it("renders the oversized background heading", () => {
    render(<PapadExplorer />);
    expect(screen.getByRole("heading", { name: "Varieties" })).toBeInTheDocument();
  });

  it("duplicates the four varieties for the marquee loop", () => {
    render(<PapadExplorer />);
    for (const title of [
      "Moong Special",
      "Masala Punch",
      "Garlic Infusion",
      "Udad Traditional",
    ]) {
      expect(screen.getAllByRole("heading", { name: title })).toHaveLength(2);
    }
  });

  it("renders eight pixel cards in total", () => {
    render(<PapadExplorer />);
    expect(screen.getAllByText("Signature Type")).toHaveLength(8);
  });
});
