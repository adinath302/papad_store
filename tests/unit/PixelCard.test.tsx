import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import PixelCard from "@/components/Home/PixelCard";

describe("PixelCard", () => {
  it("renders the title and the signature label", () => {
    render(<PixelCard title="Moong Special" img="/moong.jpg" />);
    expect(screen.getByRole("heading", { name: "Moong Special" })).toBeInTheDocument();
    expect(screen.getByText("Signature Type")).toBeInTheDocument();
  });

  it("renders the image with the title as alt text", () => {
    render(<PixelCard title="Masala Punch" img="/masala.jpg" />);
    const img = screen.getByRole("img", { name: "Masala Punch" });
    expect(img).toHaveAttribute("src", "/masala.jpg");
  });
});
