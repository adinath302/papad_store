import { test, expect } from "@playwright/test";

// Responsive UI e2e: the main storefront pages must fit three common
// viewports without a horizontal scrollbar and keep their key content usable.

const viewports = [
  { name: "mobile", width: 390, height: 844 },
  { name: "tablet", width: 768, height: 1024 },
  { name: "desktop", width: 1440, height: 900 },
];

async function horizontalOverflow(page: import("@playwright/test").Page) {
  return page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
}

for (const vp of viewports) {
  test.describe(`${vp.name} ${vp.width}x${vp.height}`, () => {
    test.use({ viewport: { width: vp.width, height: vp.height } });

    test("home page fits the viewport and shows the hero", async ({ page }) => {
      await page.goto("/");

      await expect(
        page.getByRole("heading", { name: "Authentic Taste" }),
      ).toBeVisible();
      await expect(page.getByText("Crafted with tradition").first()).toBeVisible();

      expect(await horizontalOverflow(page)).toBeLessThanOrEqual(1);
    });

    test("navigation is reachable", async ({ page }) => {
      await page.goto("/");

      // Desktop and tablet show the inline navbar; mobile uses the drawer toggle.
      const productLink = page.getByRole("link", { name: "Products" }).first();
      const menuToggle = page.getByRole("button", { name: "Toggle menu" });

      if (vp.width < 768) {
        await expect(menuToggle).toBeVisible();
        await menuToggle.click();
        await expect(
          page.getByRole("banner").getByRole("link", { name: "About Us" }),
        ).toBeVisible();
      } else {
        await expect(productLink).toBeVisible();
      }
    });

    test("products page keeps its controls usable", async ({ page }) => {
      await page.goto("/products");

      await expect(
        page.getByRole("heading", { name: "Our Collection" }),
      ).toBeVisible();
      await expect(
        page.getByPlaceholder("Search for papads, kurdai, or snacks..."),
      ).toBeVisible();

      expect(await horizontalOverflow(page)).toBeLessThanOrEqual(1);
    });
  });
}
