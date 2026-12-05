import { describe, it, expect, beforeEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import SearchBar from "@/components/Products/SearchBar";
import { routerPush, __resetNavigation } from "next/navigation";

beforeEach(() => {
  __resetNavigation();
});

describe("SearchBar", () => {
  it("renders the placeholder and the initial value", () => {
    render(<SearchBar initialSearch="papad" />);
    const input = screen.getByPlaceholderText(/Search for papads/i);
    expect(input).toHaveValue("papad");
  });

  it("navigates with the encoded query on submit", () => {
    render(<SearchBar />);
    const input = screen.getByPlaceholderText(/Search for papads/i);

    fireEvent.change(input, { target: { value: "moong dal" } });
    fireEvent.submit(input.closest("form")!);

    expect(routerPush).toHaveBeenCalledWith("/products?search=moong%20dal");
  });

  it("trims whitespace and falls back to the full listing for an empty search", () => {
    render(<SearchBar />);
    const input = screen.getByPlaceholderText(/Search for papads/i);

    fireEvent.change(input, { target: { value: "   " } });
    fireEvent.submit(input.closest("form")!);

    expect(routerPush).toHaveBeenCalledWith("/products");
  });
});
