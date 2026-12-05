import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import Analytics from "@/components/Analytics";

afterEach(() => {
  vi.unstubAllEnvs();
  delete (window as unknown as { gtag?: unknown }).gtag;
});

describe("Analytics", () => {
  it("renders nothing when no analytics ids are configured", () => {
    vi.stubEnv("NEXT_PUBLIC_GA_ID", "");
    vi.stubEnv("NEXT_PUBLIC_FB_PIXEL_ID", "");
    const { container } = render(<Analytics />);
    expect(container).toBeEmptyDOMElement();
  });

  it("injects the Google Analytics scripts when a GA id exists", () => {
    vi.stubEnv("NEXT_PUBLIC_GA_ID", "G-TEST123");
    vi.stubEnv("NEXT_PUBLIC_FB_PIXEL_ID", "");
    render(<Analytics />);
    expect(screen.getAllByTestId("next-script").length).toBe(2);
  });

  it("injects the Facebook pixel script when a pixel id exists", () => {
    vi.stubEnv("NEXT_PUBLIC_GA_ID", "");
    vi.stubEnv("NEXT_PUBLIC_FB_PIXEL_ID", "1234567890");
    render(<Analytics />);
    expect(screen.getAllByTestId("next-script").length).toBe(1);
  });

  it("sends a page_view to gtag once the global is present", async () => {
    vi.stubEnv("NEXT_PUBLIC_GA_ID", "G-TEST123");
    vi.stubEnv("NEXT_PUBLIC_FB_PIXEL_ID", "");
    const gtag = vi.fn();
    (window as unknown as { gtag: unknown }).gtag = gtag;

    render(<Analytics />);

    await waitFor(() => {
      expect(gtag).toHaveBeenCalledWith("config", "G-TEST123", expect.objectContaining({ page_path: "/" }));
    });
  });
});
