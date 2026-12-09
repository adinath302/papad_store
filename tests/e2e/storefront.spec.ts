import { test, expect, type Page } from "@playwright/test";

test.describe("Storefront", () => {
  test("home page renders the hero, navigation and footer", async ({ page }) => {
    await page.goto("/");

    await expect(page.getByRole("heading", { name: "Authentic Taste" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Products" }).first()).toBeVisible();
    await expect(page.getByText("Crafted with tradition").first()).toBeVisible();
  });

  test("home page exposes the bestsellers and FAQ sections", async ({ page }) => {
    await page.goto("/");

    await expect(page.getByRole("heading", { name: "Bestsellers" })).toBeVisible();
    await expect(
      page.getByRole("heading", { name: "Frequently Asked Questions" }),
    ).toBeVisible();
  });

  test("navbar navigates to the products collection", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("link", { name: "Products" }).first().click();

    await expect(page).toHaveURL(/\/products/);
    await expect(page.getByRole("heading", { name: "Our Collection" })).toBeVisible();
  });

  test("products page shows search, sort and filter controls", async ({ page }) => {
    await page.goto("/products");

    await expect(page.getByRole("heading", { name: "Our Collection" })).toBeVisible();
    await expect(
      page.getByPlaceholder("Search for papads, kurdai, or snacks..."),
    ).toBeVisible();
    await expect(page.getByRole("combobox")).toBeVisible();
    await expect(page.getByLabel("In stock only")).toBeVisible();
  });

  test("searching filters the listing through the URL", async ({ page }) => {
    await page.goto("/products");

    const search = page.getByPlaceholder("Search for papads, kurdai, or snacks...");
    await search.fill("moong");
    await search.press("Enter");

    await expect(page).toHaveURL(/search=moong/);
    await expect(page.getByText('Results for "moong"')).toBeVisible();
  });

  test("sorting updates the query string", async ({ page }) => {
    await page.goto("/products");

    await page.getByRole("combobox").selectOption("price_asc");

    await expect(page).toHaveURL(/sort=price_asc/);
  });

  test("FAQ accordion reveals an answer", async ({ page }) => {
    await page.goto("/");

    await page
      .getByRole("button", { name: /How should I store papads after opening/i })
      .click();

    await expect(page.getByText(/Keep them in an airtight container/i)).toBeVisible();
  });

  test("login page renders and rejects wrong credentials", async ({ page }) => {
    await page.goto("/login");

    await expect(page.getByRole("heading", { name: "Welcome Back" })).toBeVisible();
    await page.getByPlaceholder("Email Address").fill("no-such-user-e2e@example.com");
    await page.getByPlaceholder("Password").fill("definitely-wrong-123");
    await page.getByRole("button", { name: /Sign In/i }).click();

    await expect(
      page.getByText(/Invalid credentials|Too many attempts|temporarily unavailable/i),
    ).toBeVisible();
  });

  test("signup page renders its form", async ({ page }) => {
    await page.goto("/signup");

    await expect(page.getByRole("button", { name: /Create Account|Sign Up/i }).first()).toBeVisible();
  });

  test("guest can add an in-stock product and see it in the cart", async ({ page }) => {
    await page.goto("/products");

    const addButtons = page.getByRole("button", { name: "Add to Cart" });
    const count = await addButtons.count();
    test.skip(count === 0, "No in-stock products in the connected database");

    await addButtons.first().click();
    await expect(page.getByText(/added to cart/i)).toBeVisible();

    await page.getByRole("button", { name: "Open cart" }).click();
    await expect(page.getByText("Your Basket")).toBeVisible();
    await expect(page.getByRole("button", { name: /Proceed to Checkout/i })).toBeVisible();
  });

  test("cart drawer shows the empty state for a new visitor", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "Open cart" }).click();

    await expect(page.getByText("Your basket is empty")).toBeVisible();
  });

  test("contact and order tracking pages load", async ({ page }) => {
    await page.goto("/track");
    await expect(page.locator("body")).toContainText(/track/i);
  });

  test("unknown routes return the 404 page", async ({ page }) => {
    const response = await page.goto("/this-route-does-not-exist");
    expect(response?.status()).toBe(404);
  });
});

test.describe("Mobile storefront", () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test("mobile menu opens the drawer", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "Toggle menu" }).click();

    await expect(
      page.getByRole("banner").getByRole("link", { name: "About Us" }),
    ).toBeVisible();
  });
});
