import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import ProductReviews from "@/components/Products/ProductReviews";
import { ToastProvider } from "@/components/Toast/ToastProvider";
import { __resetNavigation, __setPathname } from "next/navigation";

const reviewsPayload = {
  reviews: [
    {
      id: "r1",
      name: "Asha",
      rating: 5,
      comment: "Perfect crunch",
      createdAt: "2026-01-10T00:00:00.000Z",
    },
  ],
  avgRating: 5,
  total: 1,
};

function renderReviews() {
  return render(
    <ToastProvider>
      <ProductReviews productId="p1" />
    </ToastProvider>,
  );
}

beforeEach(() => {
  __resetNavigation();
  __setPathname("/products/p1");
  document.cookie = "isLoggedIn=; Max-Age=0; path=/";
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => new Response(JSON.stringify(reviewsPayload), { status: 200 })),
  );
});

describe("ProductReviews", () => {
  it("renders the fetched reviews with the average rating", async () => {
    renderReviews();

    expect(await screen.findByText("Perfect crunch")).toBeInTheDocument();
    expect(screen.getByText("Asha")).toBeInTheDocument();
    expect(screen.getByText("(1)")).toBeInTheDocument();
  });

  it("shows the empty state when the product has no reviews", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        new Response(JSON.stringify({ reviews: [], avgRating: 0, total: 0 }), { status: 200 }),
      ),
    );
    renderReviews();

    expect(await screen.findByText(/No reviews yet/i)).toBeInTheDocument();
  });

  it("asks signed-out visitors to sign in with a redirect back", async () => {
    renderReviews();

    const link = await screen.findByRole("link", { name: /Sign in to review/i });
    expect(link.getAttribute("href")).toBe(
      `/login?redirect=${encodeURIComponent("/products/p1")}`,
    );
  });

  it("shows the review form to signed-in users", async () => {
    document.cookie = "isLoggedIn=true; path=/";
    renderReviews();

    expect(await screen.findByText("Write a Review")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Submit Review" })).toBeInTheDocument();
  });

  it("submits a review and confirms it", async () => {
    document.cookie = "isLoggedIn=true; path=/";
    const fetchMock = vi.fn(async () =>
      new Response(
        JSON.stringify({
          id: "r2",
          name: "Ravi",
          rating: 4,
          comment: "Lovely taste",
          createdAt: "2026-02-01T00:00:00.000Z",
        }),
        { status: 200 },
      ),
    );
    vi.stubGlobal("fetch", fetchMock);
    renderReviews();

    const textarea = await screen.findByPlaceholderText("Share your experience...");
    fireEvent.change(textarea, { target: { value: "Lovely taste" } });
    fireEvent.submit(textarea.closest("form")!);

    await waitFor(() => {
      expect(screen.getByText("Review submitted!")).toBeInTheDocument();
    });
    const calls = fetchMock.mock.calls as unknown as [string, RequestInit][];
    const postCall = calls.find(([, options]) => options?.method === "POST");
    expect(postCall?.[0]).toBe("/api/reviews");
    expect(JSON.parse(String(postCall?.[1].body))).toEqual({
      rating: 5,
      comment: "Lovely taste",
      productId: "p1",
    });
  });

  it("surfaces a server error when the review is rejected", async () => {
    document.cookie = "isLoggedIn=true; path=/";
    vi.stubGlobal(
      "fetch",
      vi.fn(async (_url: string, options?: RequestInit) => {
        if (options?.method === "POST") {
          return new Response(JSON.stringify({ error: "You already reviewed this" }), {
            status: 400,
          });
        }
        return new Response(JSON.stringify(reviewsPayload), { status: 200 });
      }),
    );
    renderReviews();

    const textarea = await screen.findByPlaceholderText("Share your experience...");
    fireEvent.change(textarea, { target: { value: "Another opinion" } });
    fireEvent.submit(textarea.closest("form")!);

    await waitFor(() => {
      expect(screen.getByText("You already reviewed this")).toBeInTheDocument();
    });
  });
});
