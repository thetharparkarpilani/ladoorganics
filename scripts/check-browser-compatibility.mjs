import { chromium, firefox, webkit } from "playwright";

const origin = process.env.LADO_SITE_ORIGIN || "https://ladoorganics.in";
const routes = ["/", "/store", "/our-story", "/contact"];
const viewports = [
  { name: "desktop", width: 1365, height: 900 },
  { name: "mobile", width: 390, height: 844 },
];
const engines = [
  { name: "chromium", browserType: chromium },
  { name: "firefox", browserType: firefox },
  { name: "webkit", browserType: webkit },
];
const failures = [];
const warnings = [];

function report(level, message) {
  console.log(`[${level}] ${message}`);
  if (level === "FAIL") failures.push(message);
  if (level === "WARN") warnings.push(message);
}

for (const engine of engines) {
  let browser;
  try {
    browser = await engine.browserType.launch({ headless: true });
  } catch (error) {
    report("FAIL", `${engine.name} could not launch: ${error.message}`);
    continue;
  }

  for (const viewport of viewports) {
    const context = await browser.newContext({
      viewport: { width: viewport.width, height: viewport.height },
      isMobile: viewport.name === "mobile" && engine.name !== "firefox",
      deviceScaleFactor: viewport.name === "mobile" ? 2 : 1,
      reducedMotion: "reduce",
    });

    for (const route of routes) {
      const url = new URL(route, origin).href;
      const page = await context.newPage();
      const pageErrors = [];
      page.on("pageerror", (error) => pageErrors.push(error.message));

      try {
        const response = await page.goto(url, { waitUntil: "domcontentloaded", timeout: 30000 });
        if (!response || response.status() >= 400) {
          report("FAIL", `${engine.name}/${viewport.name} ${route} returned ${response?.status() ?? "no response"}`);
        } else {
          const title = await page.title();
          if (!title.trim()) report("FAIL", `${engine.name}/${viewport.name} ${route} has no document title`);
          const viewportMeta = await page.locator('meta[name="viewport"]').count();
          if (!viewportMeta) report("FAIL", `${engine.name}/${viewport.name} ${route} has no viewport metadata`);
          const mainCount = await page.locator("main").count();
          if (!mainCount) report("WARN", `${engine.name}/${viewport.name} ${route} has no main landmark`);
          const dimensions = await page.evaluate(() => ({
            width: document.documentElement.scrollWidth,
            viewport: window.innerWidth,
          }));
          if (dimensions.width > dimensions.viewport + 2) {
            report("WARN", `${engine.name}/${viewport.name} ${route} has horizontal overflow (${dimensions.width}px > ${dimensions.viewport}px)`);
          }
          report("PASS", `${engine.name}/${viewport.name} ${route} HTTP ${response.status()}`);
        }
        for (const message of pageErrors) report("FAIL", `${engine.name}/${viewport.name} ${route} runtime error: ${message}`);
      } catch (error) {
        report("FAIL", `${engine.name}/${viewport.name} ${route} navigation failed: ${error.message}`);
      } finally {
        await page.close();
      }
    }
    await context.close();
  }
  await browser.close();
}

console.log(`Browser compatibility summary: ${failures.length} failure(s), ${warnings.length} warning(s).`);
if (failures.length) process.exitCode = 1;
