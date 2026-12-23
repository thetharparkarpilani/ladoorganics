const { test, expect } = require("@playwright/test");

for (const route of ["/", "/store", "/login", "/contact"]) {
  test(`cross-browser page rendering: ${route}`, async ({ page }) => {
    const pageErrors = [];
    page.on("pageerror", error => pageErrors.push(error.message));
    const response = await page.goto(route, { waitUntil: "domcontentloaded" });
    expect(response && response.status()).toBeLessThan(500);
    await expect(page.locator("body")).not.toBeEmpty();
    expect(pageErrors).toEqual([]);
  });
}

test("responsive navigation remains within the viewport", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/", { waitUntil: "domcontentloaded" });
  const dimensions = await page.evaluate(() => ({
    viewport: document.documentElement.clientWidth,
    document: document.documentElement.scrollWidth
  }));
  expect(dimensions.document).toBeLessThanOrEqual(dimensions.viewport + 2);
});
