import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import StockNotificationForm from "@/components/StockNotificationForm";
import { ToastProvider } from "@/components/Toast/ToastProvider";

function renderForm(inStock = false) {
  return render(
    <ToastProvider>
      <StockNotificationForm productId="p1" inStock={inStock} />
    </ToastProvider>,
  );
}

describe("StockNotificationForm", () => {
  it("renders nothing when the product is in stock", () => {
    const { container } = renderForm(true);
    expect(container.querySelector("form")).toBeNull();
  });

  it("renders the email form when the product is out of stock", () => {
    renderForm();
    expect(screen.getByRole("heading", { name: /Notify me when back in stock/i })).toBeInTheDocument();
    expect(screen.getByPlaceholderText("Enter your email")).toBeRequired();
  });

  it("posts the email and product id, then confirms", async () => {
    const fetchMock = vi.fn(async (url: string) => {
      if (String(url).includes("/api/csrf")) {
        return new Response(JSON.stringify({ token: "test-csrf" }), { status: 200 });
      }
      return new Response("{}", { status: 200 });
    });
    vi.stubGlobal("fetch", fetchMock);
    renderForm();

    fireEvent.change(screen.getByPlaceholderText("Enter your email"), {
      target: { value: "buyer@example.com" },
    });
    fireEvent.submit(screen.getByPlaceholderText("Enter your email").closest("form")!);

    await waitFor(() => {
      expect(screen.getByText(/You'll be notified when this product is back in stock/i)).toBeInTheDocument();
    });
    const realCall = fetchMock.mock.calls.find(([u]) =>
      String(u).includes("/api/stock-notifications"),
    ) as unknown as [string, RequestInit];
    const [url, options] = realCall;
    expect(url).toBe("/api/stock-notifications");
    expect(JSON.parse(String(options.body))).toEqual({
      email: "buyer@example.com",
      productId: "p1",
    });
  });

  it("warns when the email is already subscribed", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response("{}", { status: 409 })));
    renderForm();

    fireEvent.change(screen.getByPlaceholderText("Enter your email"), {
      target: { value: "buyer@example.com" },
    });
    fireEvent.submit(screen.getByPlaceholderText("Enter your email").closest("form")!);

    await waitFor(() => {
      expect(
        screen.getByText("You are already subscribed for this product"),
      ).toBeInTheDocument();
    });
  });

  it("shows an error toast when the request fails", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response("{}", { status: 500 })));
    renderForm();

    fireEvent.change(screen.getByPlaceholderText("Enter your email"), {
      target: { value: "buyer@example.com" },
    });
    fireEvent.submit(screen.getByPlaceholderText("Enter your email").closest("form")!);

    await waitFor(() => {
      expect(screen.getByText(/Failed to subscribe/i)).toBeInTheDocument();
    });
  });
});
