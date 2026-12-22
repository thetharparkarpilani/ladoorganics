const origin = "https://ladoorganics.in";
const sitemapUrl = new URL("/sitemap.xml", origin);
const userAgents = {
  desktop: "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/131.0.0.0 Safari/537.36",
  mobile: "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Chrome/131.0.0.0 Mobile Safari/537.36",
};
const failures = [];
const warnings = [];
const checkedLinks = new Set();
const timeoutMs = 15000;
const maxPages = 100;
const maxLinks = 250;

function log(kind, message) {
  console.log(`[${kind}] ${message}`);
  if (kind === "FAIL") failures.push(message);
  if (kind === "WARN") warnings.push(message);
}

async function request(url, userAgent = userAgents.desktop) {
  const started = Date.now();
  const response = await fetch(url, {
    redirect: "follow",
    headers: { "user-agent": userAgent, accept: "text/html,application/xml,text/plain,*/*" },
    signal: AbortSignal.timeout(timeoutMs),
  });
  return { response, elapsed: Date.now() - started, finalUrl: response.url };
}

function decodeXml(value) {
  return value.replaceAll("&amp;", "&").replaceAll("&lt;", "<").replaceAll("&gt;", ">").replaceAll("&quot;", '"').replaceAll("&apos;", "'");
}

function extractSitemapUrls(xml) {
  return [...xml.matchAll(/<loc>\s*([\s\S]*?)\s*<\/loc>/gi)]
    .map((match) => decodeXml(match[1].trim()))
    .filter(Boolean);
}

function extractLinks(html, pageUrl) {
  const links = [];
  for (const match of html.matchAll(/<a\b[^>]*href\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))[^>]*>/gi)) {
    const raw = match[1] ?? match[2] ?? match[3];
    if (!raw || raw.startsWith("#") || /^(mailto:|tel:|javascript:|data:)/i.test(raw)) continue;
    try {
      const url = new URL(raw, pageUrl);
      if (url.origin === origin && !url.pathname.startsWith("/admin") && !url.pathname.startsWith("/api/")) {
        url.hash = "";
        links.push(url.href);
      }
    } catch {}
  }
  return links;
}

function inspectHtml(html, pageUrl, device) {
  const title = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1]?.replace(/\s+/g, " ").trim();
  const canonical = html.match(/<link\b[^>]*rel=["']canonical["'][^>]*href=["']([^"']+)["'][^>]*>/i)?.[1]
    ?? html.match(/<link\b[^>]*href=["']([^"']+)["'][^>]*rel=["']canonical["'][^>]*>/i)?.[1];
  const h1 = html.match(/<h1\b[^>]*>([\s\S]*?)<\/h1>/i)?.[1]?.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
  const viewport = /<meta\b[^>]*name=["']viewport["']/i.test(html);
  const robotsNoindex = /<meta\b[^>]*name=["']robots["'][^>]*content=["'][^"']*noindex/i.test(html);
  if (!title) log("FAIL", `${pageUrl} (${device}) has no title element`);
  if (!h1) log("WARN", `${pageUrl} (${device}) has no detectable H1`);
  if (!viewport) log("FAIL", `${pageUrl} (${device}) has no responsive viewport meta tag`);
  if (robotsNoindex) log("FAIL", `${pageUrl} (${device}) is marked noindex`);
  if (canonical) {
    try {
      const canonicalUrl = new URL(canonical, pageUrl);
      if (canonicalUrl.origin !== origin) log("FAIL", `${pageUrl} canonical points outside the primary domain: ${canonicalUrl.href}`);
    } catch {
      log("FAIL", `${pageUrl} has an invalid canonical URL`);
    }
  } else {
    log("WARN", `${pageUrl} has no detectable canonical link`);
  }
}

async function checkPage(url) {
  let desktopHtml = "";
  try {
    const { response, elapsed, finalUrl } = await request(url);
    if (!response.ok) {
      log("FAIL", `${url} returned HTTP ${response.status}`);
      return [];
    }
    if (new URL(finalUrl).origin !== origin) log("FAIL", `${url} redirected outside the canonical domain to ${finalUrl}`);
    if (elapsed > 5000) log("WARN", `${url} desktop response took ${elapsed} ms`);
    desktopHtml = await response.text();
    inspectHtml(desktopHtml, url, "desktop");
    log("PASS", `${url} desktop HTTP ${response.status} in ${elapsed} ms`);
  } catch (error) {
    log("FAIL", `${url} desktop request failed: ${error.message}`);
    return [];
  }

  try {
    const { response, elapsed, finalUrl } = await request(url, userAgents.mobile);
    if (!response.ok) log("FAIL", `${url} mobile user-agent returned HTTP ${response.status}`);
    else {
      if (new URL(finalUrl).origin !== origin) log("FAIL", `${url} mobile request redirected outside canonical domain`);
      const html = await response.text();
      inspectHtml(html, url, "mobile");
      if (elapsed > 7000) log("WARN", `${url} mobile response took ${elapsed} ms`);
      log("PASS", `${url} mobile user-agent HTTP ${response.status} in ${elapsed} ms`);
    }
  } catch (error) {
    log("FAIL", `${url} mobile request failed: ${error.message}`);
  }

  return extractLinks(desktopHtml, url);
}

async function main() {
  log("INFO", "Starting sitemap, SEO, responsive-delivery and internal-link checks");
  const sitemapResponse = await request(sitemapUrl.href);
  if (!sitemapResponse.response.ok) throw new Error(`Sitemap returned HTTP ${sitemapResponse.response.status}`);
  const sitemap = await sitemapResponse.response.text();
  const sitemapUrls = extractSitemapUrls(sitemap);
  if (!sitemapUrls.length) throw new Error("Sitemap contains no loc entries");
  const external = sitemapUrls.filter((value) => new URL(value).origin !== origin);
  for (const url of external) log("FAIL", `Sitemap contains non-canonical URL: ${url}`);
  const pages = [...new Set(sitemapUrls.filter((value) => new URL(value).origin === origin))].slice(0, maxPages);
  log("INFO", `Found ${sitemapUrls.length} sitemap URLs; auditing ${pages.length} public pages`);

  const discovered = new Set();
  for (const page of pages) {
    const links = await checkPage(page);
    for (const link of links) discovered.add(link);
  }

  const candidates = [...discovered].filter((url) => !pages.includes(url)).slice(0, maxLinks);
  for (const url of candidates) {
    if (checkedLinks.has(url)) continue;
    checkedLinks.add(url);
    try {
      const { response, finalUrl, elapsed } = await request(url);
      if (!response.ok) log("FAIL", `Internal link ${url} returned HTTP ${response.status}`);
      else if (new URL(finalUrl).origin !== origin) log("WARN", `Internal link ${url} redirects to ${finalUrl}`);
      else log("PASS", `Internal link ${url} returned HTTP ${response.status} in ${elapsed} ms`);
    } catch (error) {
      log("FAIL", `Internal link ${url} failed: ${error.message}`);
    }
  }

  log("INFO", `Audited ${pages.length} sitemap pages and ${checkedLinks.size} additional internal links; ${warnings.length} warning(s), ${failures.length} failure(s)`);
  if (failures.length) process.exitCode = 1;
}

main().catch((error) => {
  console.error(`[FAIL] Site quality audit aborted: ${error.message}`);
  process.exitCode = 1;
});
