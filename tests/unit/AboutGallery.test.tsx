import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen, fireEvent, act } from "@testing-library/react";
import AboutGallery from "@/components/About/AboutGallery";

afterEach(() => {
  vi.useRealTimers();
});

const visibleIndex = (container: HTMLElement) => {
  const slides = Array.from(container.querySelectorAll(".absolute.inset-0")) as HTMLElement[];
  return slides.findIndex((slide) => slide.className.includes("opacity-100"));
};

describe("AboutGallery", () => {
  it("renders six slides and six dots", () => {
    const { container } = render(<AboutGallery />);
    expect(screen.getAllByRole("button", { name: /Go to gallery image/ })).toHaveLength(6);
    expect(container.querySelectorAll("img")).toHaveLength(6);
  });

  it("starts on the first slide", () => {
    const { container } = render(<AboutGallery />);
    expect(visibleIndex(container)).toBe(0);
  });

  it("jumps to a slide when its dot is clicked", () => {
    const { container } = render(<AboutGallery />);
    fireEvent.click(screen.getByRole("button", { name: "Go to gallery image 4" }));
    expect(visibleIndex(container)).toBe(3);
  });

  it("auto-advances every 4.5 seconds and wraps around", () => {
    vi.useFakeTimers();
    const { container } = render(<AboutGallery />);

    act(() => {
      vi.advanceTimersByTime(4600);
    });
    expect(visibleIndex(container)).toBe(1);

    act(() => {
      vi.advanceTimersByTime(4600 * 5);
    });
    expect(visibleIndex(container)).toBe(0);
  });
});
