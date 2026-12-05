import { describe, it, expect } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import ProductGallery from "@/components/ProductGallery";

const images = [
  { id: "i1", url: "/one.jpg", alt: "front" },
  { id: "i2", url: "/two.jpg", alt: "back" },
  { id: "i3", url: "/three.jpg", alt: null },
];

describe("ProductGallery", () => {
  it("falls back to the default product image when there are none", () => {
    render(<ProductGallery images={[]} title="Moong Special" />);
    const img = screen.getByRole("img", { name: "Moong Special" });
    expect(img).toHaveAttribute("src", "/use_everywhere.jpg");
    expect(screen.queryAllByRole("button")).toHaveLength(0);
  });

  it("renders a single image without thumbnails", () => {
    render(<ProductGallery images={[images[0]]} title="Moong Special" />);
    expect(screen.getByRole("img", { name: "front" })).toHaveAttribute("src", "/one.jpg");
    expect(screen.queryAllByRole("button")).toHaveLength(0);
  });

  it("renders a thumbnail per image", () => {
    render(<ProductGallery images={images} title="Moong Special" />);
    expect(screen.getAllByRole("button")).toHaveLength(3);
  });

  it("swaps the main image when a thumbnail is clicked", () => {
    const { container } = render(<ProductGallery images={images} title="Moong Special" />);
    const buttons = screen.getAllByRole("button");

    fireEvent.click(buttons[1]);

    const mainImage = container.querySelector(
      ".aspect-square img",
    ) as HTMLImageElement;
    expect(mainImage).toHaveAttribute("src", "/two.jpg");
  });

  it("uses a generated alt text when the image has none", () => {
    render(<ProductGallery images={images} title="Moong Special" />);
    expect(screen.getByRole("img", { name: "Moong Special 3" })).toBeInTheDocument();
  });
});
