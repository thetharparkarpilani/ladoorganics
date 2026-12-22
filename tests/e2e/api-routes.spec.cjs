const { test, expect } = require("@playwright/test");
const fs = require("node:fs");
const path = require("node:path");

const inventory = JSON.parse(fs.readFileSync(path.join(__dirname, "../route-inventory.json"), "utf8"));
const methodsPattern = /export\s+(?:async\s+)?function\s+(GET|POST|PUT|PATCH|DELETE|OPTIONS|HEAD)\b|export\s+const\s+(GET|POST|PUT|PATCH|DELETE|OPTIONS|HEAD)\s*=/g;
const protectedAreas = new Set(["admin", "internal", "customer-account"]);

function routeUrl(sourcePath) {
  return sourcePath
    .replace(/^src\/app/, "")
    .replace(/\/route\.ts$/, "")
    .replace(/\[(?:id|batchCode)\]/g, "e2e-placeholder");
}

const apiRoutes = inventory.routes
  .filter(item => item.path.startsWith("src/app/api/"))
  .flatMap(item => {
    const source = fs.readFileSync(path.join(process.cwd(), item.path), "utf8");
    const methods = [...source.matchAll(methodsPattern)].map(match => match[1] || match[2]);
    return [...new Set(methods)].map(method => ({ ...item, method, url: routeUrl(item.path) }));
  });

test.describe("API handler runtime coverage", () => {
  for (const item of apiRoutes) {
    test(`${item.method} ${item.url} responds safely without credentials`, async ({ request }) => {
      const options = {
        method: item.method,
        headers: { "content-type": "application/json", accept: "application/json" },
        ...(item.method === "GET" || item.method === "HEAD" || item.method === "OPTIONS" ? {} : { data: {} })
      };
      const response = await request.fetch(item.url, options);
      const status = response.status();
      const acceptable = [200, 201, 202, 204, 400, 401, 403, 404, 405, 409, 410, 413, 415, 422, 429, 501, 503];
      expect(acceptable, `${item.method} ${item.url} returned unexpected HTTP ${status}`).toContain(status);

      if (protectedAreas.has(item.area)) {
        expect([400, 401, 403, 404, 405, 429, 503],
          `${item.method} ${item.url} unexpectedly allowed an anonymous request`).toContain(status);
      }

      const body = await response.text();
      expect(body).not.toMatch(/DATABASE_URL|SUPABASE_CA_CERT|node_modules| at Object\./i);
    });
  }
});

test("public health endpoint returns a minimal, non-sensitive status", async ({ request }) => {
  const response = await request.get("/api/health");
  expect(response.status()).toBe(200);
  const body = await response.json();
  expect(body.status).toBe("ok");
  expect(body.service).toBe("lado-organics-web");
  expect(JSON.stringify(body)).not.toMatch(/database|secret|token|supabase/i);
  expect(response.headers()["cache-control"]).toContain("no-store");
});

test("anonymous customer and staff endpoints never disclose account records", async ({ request }) => {
  for (const url of ["/api/dashboard/customer", "/api/admin/session"]) {
    const response = await request.get(url);
    expect(response.status()).toBe(401);
    const body = await response.json();
    expect(body).not.toHaveProperty("orders");
    expect(body).not.toHaveProperty("customers");
    expect(body).not.toHaveProperty("staff");
  }
});

test("checkout API rejects invalid phone input before opening a database transaction", async ({ request }) => {
  const response = await request.post("/api/orders", {
    headers: { "Idempotency-Key": "11111111-1111-4111-8111-111111111111" },
    data: {
      customerName: "Synthetic Customer",
      email: "customer@example.test",
      phone: "1234567890",
      addressLine1: "Test address",
      city: "Pilani",
      state: "Rajasthan",
      postalCode: "333031",
      paymentMethod: "cash_on_delivery",
      items: [{ sku: "LO-E2E-GHEE", quantity: 1 }]
    }
  });
  expect(response.status()).toBe(400);
  expect((await response.json()).fieldErrors.phone).toMatch(/valid 10-digit Indian mobile/i);
});

test("online payment endpoints fail closed when the gateway is disabled", async ({ request }) => {
  const response = await request.post("/api/payments/verify", { data: {} });
  expect(response.status()).toBe(410);
  expect((await response.json()).error).toMatch(/not enabled/i);
});
