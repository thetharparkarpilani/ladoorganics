const { test, expect } = require("@playwright/test");
const AxeBuilder = require("@axe-core/playwright").default;

const publicRoutes = ["/", "/store", "/login", "/checkout", "/contact"];

test.describe("Accessibility baseline (axe-core)", () => {
  for (const route of publicRoutes) {
    test(`critical accessibility scan: ${route}`, async ({ page }) => {
      await page.goto(route, { waitUntil: "domcontentloaded" });
      const results = await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
        .analyze();
      const critical = results.violations.filter(item => item.impact === "critical");
      expect(critical, critical.map(item => `${item.id}: ${item.help}`).join("\n")).toEqual([]);
    });
  }
});

test("health endpoint remains stable under a concurrent synthetic request burst", async ({ request }) => {
  const count = 40;
  const responses = await Promise.all(Array.from({ length: count }, () => request.get("/api/health")));
  for (const response of responses) {
    expect(response.status()).toBe(200);
    expect((await response.json()).status).toBe("ok");
  }
});

test("anonymous privileged API requests remain denied under concurrent access", async ({ request }) => {
  const targets = ["/api/admin/session", "/api/admin/stats", "/api/dashboard/customer"];
  const responses = await Promise.all(Array.from({ length: 30 }, (_, index) =>
    request.get(targets[index % targets.length])
  ));
  for (const response of responses) {
    expect([401, 403]).toContain(response.status());
    const body = await response.text();
    expect(body).not.toMatch(/email|phone|customer_id|staff_id|DATABASE_URL|SUPABASE_SERVICE_ROLE_KEY/i);
  }
});
