const { test, expect } = require("@playwright/test");
const fs = require("node:fs");
const path = require("node:path");

const inventory = JSON.parse(fs.readFileSync(path.join(__dirname, "../route-inventory.json"), "utf8"));

function appPath(sourcePath) {
  let route = sourcePath.replace(/^src\/app/, "").replace(/\/page\.tsx$/, "");
  route = route.replace(/\[slug\]/g, "a2-bilona-ghee").replace(/\[batchCode\]/g, "E2E-DEMO-BATCH");
  return route || "/";
}

const pages = inventory.pages.map(item => ({ ...item, url: appPath(item.path) }));

test.describe("complete App Router page surface", () => {
  for (const item of pages) {
    test(`renders ${item.url} (${item.area}) without a server error`, async ({ page }) => {
      const runtimeErrors = [];
      page.on("pageerror", error => runtimeErrors.push(error.message));
      const response = await page.goto(item.url, { waitUntil: "domcontentloaded" });
      expect(response, item.url + " did not return a document response").not.toBeNull();
      const status = response.status();
      const isDynamic = item.path.includes("[");
      expect(isDynamic ? [200, 404] : [200], `${item.url} returned HTTP ${status}`).toContain(status);
      await expect(page.locator("body")).not.toBeEmpty();
      const text = (await page.locator("body").innerText()).trim();
      expect(text.length, item.url + " rendered an empty document").toBeGreaterThan(0);
      expect(text).not.toMatch(/Application error: a server-side exception has occurred/i);
      expect(text).not.toMatch(/Internal Server Error/i);
      expect(runtimeErrors, item.url + " raised browser runtime errors").toEqual([]);
    });
  }
});

test.describe("public customer journeys", () => {
  test("home page leads to the live store collection", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("heading", { name: /Welcome to Lado Organics/i })).toBeVisible();
    await page.getByRole("link", { name: /Shop Collection/i }).first().click();
    await expect(page).toHaveURL(/\/store$/);
    await expect(page.getByRole("heading", { name: /Thoughtful products, direct from Pilani/i })).toBeVisible();
  });

  test("store search, category filters and empty results behave correctly", async ({ page }) => {
    await page.goto("/store");
    const search = page.getByRole("searchbox", { name: "Search the collection" });
    await expect(search).toBeVisible();
    await search.fill("ghee");
    await expect(page.getByText("A2 Bilona Ghee", { exact: true })).toBeVisible();
    await expect(page.getByText("Tharparkar Dhoop", { exact: true })).toHaveCount(0);
    await search.fill("item-that-does-not-exist");
    await expect(page.getByText("No products match your search and filters.")).toBeVisible();
    await search.clear();
    await page.getByRole("button", { name: "Dhoop", exact: true }).click();
    await expect(page.getByText("Tharparkar Dhoop", { exact: true })).toBeVisible();
    await expect(page.getByText("A2 Bilona Ghee", { exact: true })).toHaveCount(0);
  });

  test("Google sign-in fails safely when provider configuration is absent", async ({ page }) => {
    await page.goto("/login");
    await page.getByRole("button", { name: /Continue with Google/i }).click();
    await expect(page.getByText(/Google sign-in is not configured yet/i)).toBeVisible();
    await expect(page).toHaveURL(/\/login$/);
  });

  test("customer dashboard protects account data when signed out", async ({ page }) => {
    await page.goto("/dashboard");
    await expect(page).toHaveURL(/\/login/);
    await expect(page.getByRole("button", { name: /Continue with Google/i })).toBeVisible();
  });

  test("admin workspace redirects anonymous visitors to sign-in without rendering staff data", async ({ page }) => {
    await page.goto("/admin");
    await expect(page).toHaveURL(url => url.pathname === "/login" && url.searchParams.get("next") === "/admin" && url.searchParams.get("auth") === "required");
    await expect(page.getByRole("button", { name: /Continue with Google/i })).toBeVisible();
    await expect(page.getByText("Collected revenue", { exact: true })).toHaveCount(0);
    await expect(page.getByText("Orders awaiting action", { exact: true })).toHaveCount(0);
  });

  test("mobile layouts do not introduce horizontal page overflow", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    for (const url of ["/", "/store", "/login", "/dashboard", "/checkout"]) {
      await page.goto(url, { waitUntil: "domcontentloaded" });
      const dimensions = await page.evaluate(() => ({
        viewport: document.documentElement.clientWidth,
        content: document.documentElement.scrollWidth
      }));
      expect(dimensions.content, `${url} overflows horizontally: ${JSON.stringify(dimensions)}`)
        .toBeLessThanOrEqual(dimensions.viewport + 2);
    }
  });

  test("checkout validates phone locally, displays server field errors and completes a successful order", async ({ page }) => {
    await page.addInitScript(() => {
      localStorage.setItem("lado_cart_v3", JSON.stringify([{
        variantId: "e2e-variant-1",
        sku: "LO-E2E-GHEE",
        title: "A2 Bilona Ghee",
        priceInr: 5000,
        quantity: 1,
        maxStock: 5
      }]));
    });
    await page.route("**/api/auth/session-profile", route => route.fulfill({
      status: 401,
      contentType: "application/json",
      body: JSON.stringify({ error: "Not signed in" })
    }));
    let orderRequests = 0;
    await page.route("**/api/orders", async route => {
      orderRequests += 1;
      if (orderRequests === 1) {
        await route.fulfill({
          status: 400,
          contentType: "application/json",
          body: JSON.stringify({
            error: "Please correct the highlighted fields.",
            fieldErrors: { phone: "Enter a valid 10-digit Indian mobile number." }
          })
        });
        return;
      }
      await route.fulfill({
        status: 201,
        contentType: "application/json",
        body: JSON.stringify({
          orderNumber: "LO-E2E-0001",
          paymentMethod: "cash_on_delivery",
          totalInr: 5000
        })
      });
    });

    await page.goto("/checkout");
    await page.getByLabel("Full name *").fill("Test Customer");
    await page.getByLabel("Email *").fill("customer@example.test");
    await page.getByLabel("Phone number *").fill("1234567890");
    await page.getByLabel("PIN code *").fill("333031");
    await page.getByLabel("Address line 1 *").fill("Test address, Pilani");
    await page.getByLabel("City *").fill("Pilani");
    await page.getByLabel("State *").fill("Rajasthan");
    await page.getByRole("button", { name: "Place Order" }).click();
    await expect(page.locator('p[role="alert"]')).toContainText(/phone|mobile|valid/i);
    expect(orderRequests).toBe(0);

    await page.getByLabel("Phone number *").fill("9876543210");
    await page.getByRole("button", { name: "Place Order" }).click();
    await expect(page.locator("p[role='alert']")).toContainText(/valid 10-digit Indian mobile/i);
    expect(orderRequests).toBe(1);

    await page.getByRole("button", { name: "Place Order" }).click();
    await expect(page.getByRole("heading", { name: "Order received" })).toBeVisible();
    await expect(page.getByText("LO-E2E-0001")).toBeVisible();
    expect(orderRequests).toBe(2);
    expect(await page.evaluate(() => localStorage.getItem("lado_cart_v3"))).toBe("[]");
  });
});
