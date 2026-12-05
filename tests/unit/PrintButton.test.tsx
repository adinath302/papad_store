import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import PrintButton from "@/components/Invoice/PrintButton";

describe("PrintButton", () => {
  it("renders the print label", () => {
    render(<PrintButton />);
    expect(screen.getByRole("button", { name: /Print \/ Save PDF/i })).toBeInTheDocument();
  });

  it("calls window.print when clicked", () => {
    const printSpy = vi.spyOn(window, "print").mockImplementation(() => {});
    render(<PrintButton />);

    fireEvent.click(screen.getByRole("button", { name: /Print \/ Save PDF/i }));

    expect(printSpy).toHaveBeenCalledTimes(1);
    printSpy.mockRestore();
  });
});
