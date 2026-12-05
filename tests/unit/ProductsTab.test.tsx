import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import ProductsTab from "@/app/admin/_components/ProductsTab";

const toast = vi.fn();

function renderTab() {
  return render(
    <ProductsTab
      products={[]}
      isOwner={true}
      hasPerm={() => true}
      onProductChange={vi.fn()}
      toast={toast}
    />,
  );
}

beforeEach(() => {
  toast.mockClear();
  document.cookie = "csrf-token=test-token; path=/";
});

describe("ProductsTab create with pending images", () => {
  it("attaches pending images after creating a product", async () => {
    const fetchMock = vi.fn(async (url: string, options?: RequestInit) => {
      if (url === "/api/products" && options?.method === "POST") {
        return new Response(JSON.stringify({ id: "new-prod" }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }
      if (url === "/api/products/images" && options?.method === "POST") {
        return new Response(JSON.stringify([{ id: "img-1" }]), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }
      return new Response(JSON.stringify({}), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    });
    vi.stubGlobal("fetch", fetchMock);

    renderTab();

    // Open the create form.
    fireEvent.click(screen.getByRole("button", { name: /add product/i }));

    // Fill basic fields.
    fireEvent.change(screen.getByPlaceholderText("Product name"), {
      target: { value: "Test Papad" },
    });
    const variantLabel = screen.getByPlaceholderText("e.g. 200g, 500g, 1kg");
    const variantPrice = screen.getByPlaceholderText("Price");
    fireEvent.change(variantLabel, { target: { value: "250g" } });
    fireEvent.change(variantPrice, { target: { value: "120" } });

    // Add a pending image by URL before saving.
    const urlInput = screen.getByPlaceholderText(/paste cloudinary\/image urls/i);
    fireEvent.change(urlInput, {
      target: { value: "https://example.com/img1.jpg" },
    });
    fireEvent.click(screen.getByRole("button", { name: /add by url/i }));

    await waitFor(() => {
      expect(screen.getByAltText("")).toBeInTheDocument();
    });

    // Submit.
    fireEvent.click(screen.getByRole("button", { name: /save product/i }));

    await waitFor(() => {
      const imageCalls = fetchMock.mock.calls.filter(
        ([u, o]) => u === "/api/products/images" && (o as any)?.method === "POST",
      );
      expect(imageCalls.length).toBe(1);
    });

    const imageCall = fetchMock.mock.calls.find(
      ([u, o]) => u === "/api/products/images" && (o as any)?.method === "POST",
    );
    const body = JSON.parse((imageCall![1] as any).body);
    expect(body).toMatchObject({
      productId: "new-prod",
      urls: ["https://example.com/img1.jpg"],
    });

    // Product creation call happened first.
    const productCall = fetchMock.mock.calls.find(
      ([u, o]) => u === "/api/products" && (o as any)?.method === "POST",
    );
    expect(productCall).toBeTruthy();
  });
});
