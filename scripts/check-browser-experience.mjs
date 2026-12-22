import { chromium, firefox, webkit } from "playwright";
import AxeBuilder from "@axe-core/playwright";

const origin = process.env.LADO_SITE_ORIGIN || "https://ladoorganics.in";
const timeoutMs = 30000;
const maxRoutes = 24;
const failures = [];
const warnings = [];
const metrics = [];
const viewports = [
  { name: "small-mobile-320", width: 320, height: 740 },
  { name: "mobile-390", width: 390, height: 844 },
  { name: "tablet-768", width: 768, height: 1024 },
  { name: "desktop-1440", width: 1440, height: 900 },
];

function report(level, message) {
  console.log(`[${level}] ${message}`);
  if (level === "FAIL") failures.push(message);
  if (level === "WARN") warnings.push(message);
}

async function getRoutes(request) {
  const response = await request.get(new URL("/sitemap.xml", origin).href, { timeout: timeoutMs });
  if (!response.ok()) throw new Error(`Sitemap returned HTTP ${response.status()}`);
  const xml = await response.text();
  const urls = [...xml.matchAll(/<loc>\s*([\s\S]*?)\s*<\/loc>/gi)]
    .map((match) => match[1].trim().replaceAll("&amp;", "&"))
    .filter(Boolean);
  const routes = ["/", "/store", "/our-story", "/knowledge", "/contact"];
  for (const value of urls) {
    try {
      const parsed = new URL(value);
      const localAudit = new URL(origin).hostname === "127.0.0.1" || new URL(origin).hostname === "localhost";
      if ((localAudit || parsed.origin === origin) && !routes.includes(parsed.pathname)) routes.push(parsed.pathname);
    } catch {}
  }
  return routes.slice(0, maxRoutes);
}

async function measurePage(page) {
  return page.evaluate(() => new Promise((resolve) => {
    const result = {
      fcp: performance.getEntriesByName("first-contentful-paint")[0]?.startTime ?? null,
      lcp: null,
      cls: 0,
      longTasks: 0,
      documentWidth: document.documentElement.scrollWidth,
      viewportWidth: document.documentElement.clientWidth,
    };
    let finished = false;
    const finish = () => {
      if (finished) return;
      finished = true;
      resolve(result);
    };
    const observers = [];
    try {
      const lcpObserver = new PerformanceObserver((list) => {
        const entries = list.getEntries();
        if (entries.length) result.lcp = entries[entries.length - 1].startTime;
      });
      lcpObserver.observe({ type: "largest-contentful-paint", buffered: true });
      observers.push(lcpObserver);
      const clsObserver = new PerformanceObserver((list) => {
        for (const entry of list.getEntries()) {
          if (!entry.hadRecentInput) result.cls += entry.value;
        }
      });
      clsObserver.observe({ type: "layout-shift", buffered: true });
      observers.push(clsObserver);
      const taskObserver = new PerformanceObserver((list) => { result.longTasks += list.getEntries().length; });
      taskObserver.observe({ type: "longtask", buffered: true });
      observers.push(taskObserver);
    } catch {}
    setTimeout(() => {
      for (const observer of observers) observer.disconnect();
      finish();
    }, 1800);
  }));
}

async function auditPage(browser, route, viewport, runAxe, engineName) {
  const context = await browser.newContext({ viewport: { width: viewport.width, height: viewport.height }, deviceScaleFactor: viewport.width < 500 ? 2 : 1 });
  const page = await context.newPage();
  const pageErrors = [];
  page.on("pageerror", (error) => pageErrors.push(error.message));
  page.on("console", (message) => {
    if (message.type() === "error") pageErrors.push(message.text().slice(0, 240));
  });
  try {
    const url = new URL(route, origin).href;
    const response = await page.goto(url, { waitUntil: "domcontentloaded", timeout: timeoutMs });
    if (!response || !response.ok()) {
      report("FAIL", `${route} @ ${viewport.name}: HTTP ${response?.status() ?? "no response"}`);
      return;
    }
    await page.locator("body").waitFor({ state: "visible" });
    await page.waitForTimeout(350);
    const layout = await page.evaluate(() => ({
      width: document.documentElement.scrollWidth,
      viewport: document.documentElement.clientWidth,
      title: document.title,
      h1: document.querySelectorAll("h1").length,
      main: document.querySelectorAll("main").length,
      metaViewport: Boolean(document.querySelector('meta[name="viewport"]')),
      canonical: document.querySelector('link[rel="canonical"]')?.href ?? null,
      overflowers: [...document.querySelectorAll("body *")].map((el) => { const rect = el.getBoundingClientRect(); return { tag: el.tagName, className: typeof el.className === "string" ? el.className.slice(0, 100) : "", id: el.id, left: Math.round(rect.left), right: Math.round(rect.right), width: Math.round(rect.width), minWidth: getComputedStyle(el).minWidth }; }).filter((item) => item.right > document.documentElement.clientWidth + 2 && item.width > 0).slice(0, 8),
    }));
    if (layout.width > layout.viewport + 2) report("FAIL", `${route} @ ${viewport.name}: horizontal overflow (${layout.width}px > ${layout.viewport}px); elements: ${JSON.stringify(layout.overflowers)}`);
    if (!layout.title) report("FAIL", `${route} @ ${viewport.name}: missing document title`);
    if (!layout.metaViewport) report("FAIL", `${route} @ ${viewport.name}: missing viewport metadata`);
    if (layout.main < 1) report("WARN", `${route} @ ${viewport.name}: no main landmark detected`);
    if (layout.h1 !== 1) report("WARN", `${route} @ ${viewport.name}: expected one H1, found ${layout.h1}`);
    const canonicalOrigin = process.env.LADO_CANONICAL_ORIGIN || "https://ladoorganics.in";
    if (layout.canonical && new URL(layout.canonical).origin !== canonicalOrigin && new URL(layout.canonical).origin !== origin) report("FAIL", `${route}: canonical points outside primary domain`);
    if (pageErrors.length) report("WARN", `${route} @ ${viewport.name}: ${pageErrors.length} browser console/page error(s): ${pageErrors.slice(0, 2).join(" | ")}`);

    const perf = await measurePage(page);
    metrics.push({ route, viewport: viewport.name, ...perf });
    if (perf.fcp !== null && perf.fcp > 3000) report("WARN", `${route} @ ${viewport.name}: FCP ${Math.round(perf.fcp)}ms exceeds 3000ms target`);
    if (perf.lcp !== null && perf.lcp > 4000) report("WARN", `${route} @ ${viewport.name}: LCP ${Math.round(perf.lcp)}ms exceeds 4000ms target`);
    if (perf.cls > 0.25) report("WARN", `${route} @ ${viewport.name}: CLS ${perf.cls.toFixed(3)} exceeds 0.25 needs-improvement threshold`);

    if (runAxe) {
      const results = await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
        .analyze();
      for (const violation of results.violations) {
        const examples = violation.nodes.slice(0, 3).map((node) => node.target.join(" ") + ": " + (node.failureSummary || "").replace(/\s+/g, " ").slice(0, 180)).join(" | ");
        const message = `${route} @ ${viewport.name}: axe ${violation.impact || "unknown"} ${violation.id} — ${violation.help} (${violation.nodes.length} node(s)); ${examples}`;
        if (violation.impact === "critical") report("FAIL", message);
        else report("WARN", message);
      }
    }
    report("PASS", `${engineName}: ${route} @ ${viewport.name}: HTTP ${response.status()}, ${layout.width}x viewport ${layout.viewport}`);
  } catch (error) {
    report("FAIL", `${route} @ ${viewport.name}: ${error.message}`);
  } finally {
    await context.close();
  }
}

async function main() {
  const routesBrowser = await chromium.launch({ headless: true });
  try {
    const request = await routesBrowser.newPage();
    const routes = await getRoutes(request.request);
    await request.close();
    report("INFO", `Running real-browser audits for ${routes.length} public routes`);

    const engines = [
      { name: "Chromium", launch: chromium, routes, coreViewports: viewports, otherViewports: [viewports[1], viewports[3]] },
      { name: "Firefox", launch: firefox, routes: routes.filter((route) => ["/", "/store", "/our-story", "/contact"].includes(route)), coreViewports: viewports },
      { name: "WebKit", launch: webkit, routes: routes.filter((route) => ["/", "/store", "/our-story", "/contact"].includes(route)), coreViewports: viewports },
    ];

    for (const engine of engines) {
      const browser = await engine.launch.launch({ headless: true });
      try {
        for (const route of engine.routes) {
          const core = ["/", "/store"].includes(route);
          const sizes = core ? engine.coreViewports : (engine.otherViewports || [viewports[1], viewports[3]]);
          for (const viewport of sizes) {
            const runAxe = engine.name === "Chromium" && (viewport.width === 390 || viewport.width === 1440);
            await auditPage(browser, route, viewport, runAxe, engine.name);
          }
        }
      } finally {
        await browser.close();
      }
    }
    const avgLcp = metrics.filter((item) => item.lcp !== null).map((item) => item.lcp);
    const avgCls = metrics.map((item) => item.cls);
    report("INFO", `Browser audit complete: ${metrics.length} page/viewport runs; mean LCP ${avgLcp.length ? Math.round(avgLcp.reduce((a,b)=>a+b,0)/avgLcp.length) : "n/a"}ms; mean CLS ${avgCls.length ? (avgCls.reduce((a,b)=>a+b,0)/avgCls.length).toFixed(3) : "n/a"}; ${warnings.length} warning(s), ${failures.length} failure(s)`);
  } finally {
    await routesBrowser.close();
  }
  if (failures.length) process.exitCode = 1;
}

main().catch((error) => {
  console.error(`[FAIL] Browser experience audit aborted: ${error.message}`);
  process.exitCode = 1;
});
