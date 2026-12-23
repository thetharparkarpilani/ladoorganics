const { defineConfig } = require("@playwright/test");

module.exports = defineConfig({
  testDir: "./tests/e2e-cross-browser",
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  workers: process.env.CI ? 2 : undefined,
  timeout: 45000,
  reporter: "list",
  use: {
    baseURL: "http://127.0.0.1:3100",
    headless: true,
    actionTimeout: 10000,
    navigationTimeout: 20000
  },
  projects: [
    { name: "chromium", use: { browserName: "chromium" } },
    { name: "firefox", use: { browserName: "firefox" } },
    { name: "webkit", use: { browserName: "webkit" } }
  ],
  webServer: {
    command: "npm run start -- --hostname 127.0.0.1 --port 3100",
    url: "http://127.0.0.1:3100/api/health",
    reuseExistingServer: !process.env.CI,
    timeout: 120000,
    env: {
      PORT: "3100",
      HOSTNAME: "127.0.0.1",
      DATABASE_URL: "postgresql://lado_test:lado_test@127.0.0.1:1/lado_e2e_isolated",
      ENABLE_RAZORPAY_CHECKOUT: "false",
      CI: "true",
      LADO_E2E_TEST_MODE: "true"
    }
  }
});
