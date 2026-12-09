import { test, expect } from "@playwright/test";

// Performance e2e: basic load and stability budgets.
//
// These run against `next dev`, which is slower than a production build, so
// the budgets below are deliberately generous. They catch regressions such as
// a page that never finishes loading or a large, persistent layout shift.

declare global {
  interface Window {
    __cls?: number;
  }
}

test.describe("Performance", () => {
  test("home page finishes loading with navigation timing", async ({ page }) => {
    await page.goto("/", { waitUntil: "load" });

    const timing = await page.evaluate(() => {
      const [entry] = performance.getEntriesByType(
        "navigation",
      ) as PerformanceNavigationTiming[];
      return {
        domContentLoaded: entry?.domContentLoadedEventEnd ?? 0,
        load: entry?.loadEventEnd ?? 0,
      };
    });

    expect(timing.domContentLoaded).toBeGreaterThan(0);
    expect(timing.load).toBeGreaterThan(0);
    // Sanity ceiling only: a page that takes over 30s to load has a problem.
    expect(timing.load).toBeLessThan(30_000);
  });

  test("cumulative layout shift stays under the 0.25 threshold", async ({
    page,
  }) => {
    await page.addInitScript(() => {
      window.__cls = 0;
      new PerformanceObserver((list) => {
        for (const entry of list.getEntries() as unknown as Array<{
          value: number;
          hadRecentInput: boolean;
        }>) {
          if (!entry.hadRecentInput) window.__cls! += entry.value;
        }
      }).observe({ type: "layout-shift", buffered: true });
    });

    await page.goto("/", { waitUntil: "load" });
    // Give late images/fonts a moment to settle.
    await page.waitForTimeout(1_500);

    const cls = await page.evaluate(() => window.__cls ?? 0);
    expect(cls).toBeLessThan(0.25);
  });

  test("products page renders content below a reasonable time", async ({
    page,
  }) => {
    const started = Date.now();
    await page.goto("/products", { waitUntil: "load" });
    await expect(
      page.getByRole("heading", { name: "Our Collection" }),
    ).toBeVisible();
    const elapsed = Date.now() - started;

    expect(elapsed).toBeLessThan(30_000);
  });
});
