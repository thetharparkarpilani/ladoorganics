const origin = "https://ladoorganics.in";
const timeoutMs = 15000;
const maxPages = 100;
const maxHtmlBytes = 3 * 1024 * 1024;
const failures = [];
const warnings = [];

function report(level, message) {
  console.log(`[${level}] ${message}`);
  if (level === "FAIL") failures.push(message);
  if (level === "WARN") warnings.push(message);
}

async function fetchPage(url) {
  const started = Date.now();
  const response = await fetch(url, {
    redirect: "follow",
    headers: {
      "user-agent": "LadoOrganicsSiteQuality/1.0 (+https://ladoorganics.in)",
      accept: "text/html,application/xhtml+xml",
    },
    signal: AbortSignal.timeout(timeoutMs),
  });
  const html = await response.text();
  return { response, html, elapsed: Date.now() - started, bytes: new TextEncoder().encode(html).length };
}

function checkHtml(url, html, elapsed, bytes) {
  if (bytes > maxHtmlBytes) report("FAIL", `${url} HTML exceeds 3 MiB (${bytes} bytes)`);
  if (elapsed > 4000) report("WARN", `${url} response time is ${elapsed} ms (target <= 4000 ms)`);
  if (!/<html\b[^>]*\blang\s*=\s*["'][^"']+["']/i.test(html)) report("WARN", `${url} has no detectable html lang attribute`);
  if (!/<main\b/i.test(html)) report("WARN", `${url} has no main landmark`);
  if (!/<meta\b[^>]*name=["']description["'][^>]*content=["'][^"']+["']/i.test(html)) report("WARN", `${url} has no meta description`);

  const images = [...html.matchAll(/<img\b([^>]*)>/gi)];
  for (const [index, match] of images.entries()) {
    const attrs = match[1];
    if (!/\balt\s*=\s*(?:"[^"]*"|'[^']*')/i.test(attrs)) {
      report("WARN", `${url} image #${index + 1} has no alt attribute`);
    }
  }

  const forms = [...html.matchAll(/<form\b[\s\S]*?<\/form>/gi)];
  for (const [formIndex, formMatch] of forms.entries()) {
    const form = formMatch[0];
    const controls = [...form.matchAll(/<(input|select|textarea)\b([^>]*)>/gi)];
    for (const [controlIndex, control] of controls.entries()) {
      const attrs = control[2];
      if (/\btype\s*=\s*["'](hidden|submit|button|reset|image)["']/i.test(attrs)) continue;
      if (/\baria-label\s*=|\baria-labelledby\s*=|\btitle\s*=/i.test(attrs)) continue;
      const id = attrs.match(/\bid\s*=\s*["']([^"']+)["']/i)?.[1];
      const hasLabel = id && new RegExp(`<label\\b[^>]*for=["']${id.replace(/[.*+?^${}()|[\\]\\\\]/g, "\\\\$&")}["']`, "i").test(form);
      if (!hasLabel) report("WARN", `${url} form #${formIndex + 1} control #${controlIndex + 1} has no detectable label`);
    }
  }

  const headings = [...html.matchAll(/<h([1-6])\b/gi)].map((match) => Number(match[1]));
  if (!headings.includes(1)) report("WARN", `${url} has no H1 heading`);
  if (headings.filter((level) => level === 1).length > 1) report("WARN", `${url} has multiple H1 headings`);

  const canonical = html.match(/<link\b[^>]*rel=["']canonical["'][^>]*href=["']([^"']+)["']/i)?.[1]
    ?? html.match(/<link\b[^>]*href=["']([^"']+)["'][^>]*rel=["']canonical["']/i)?.[1];
  if (canonical) {
    try {
      if (new URL(canonical, url).origin !== origin) report("FAIL", `${url} canonical points outside ${origin}`);
    } catch {
      report("FAIL", `${url} has malformed canonical URL`);
    }
  }
}

async function main() {
  const sitemap = await fetch(`${origin}/sitemap.xml`, { signal: AbortSignal.timeout(timeoutMs) });
  if (!sitemap.ok) throw new Error(`sitemap.xml returned HTTP ${sitemap.status}`);
  const xml = await sitemap.text();
  const urls = [...xml.matchAll(/<loc>\s*([\s\S]*?)\s*<\/loc>/gi)]
    .map((match) => match[1].trim().replaceAll("&amp;", "&"))
    .filter(Boolean);
  if (!urls.length) throw new Error("Sitemap has no URLs");
  const unique = [...new Set(urls)].slice(0, maxPages);
  report("INFO", `Auditing ${unique.length} sitemap pages for performance budgets and accessibility signals`);

  for (const url of unique) {
    let parsed;
    try { parsed = new URL(url); } catch { report("FAIL", `Invalid sitemap URL: ${url}`); continue; }
    if (parsed.origin !== origin) { report("FAIL", `Non-canonical sitemap URL: ${url}`); continue; }
    try {
      const { response, html, elapsed, bytes } = await fetchPage(url);
      if (!response.ok) { report("FAIL", `${url} returned HTTP ${response.status}`); continue; }
      if (new URL(response.url).origin !== origin) report("FAIL", `${url} redirected outside canonical origin`);
      checkHtml(url, html, elapsed, bytes);
      report("PASS", `${url} HTTP ${response.status}; ${elapsed} ms; ${bytes} HTML bytes`);
    } catch (error) {
      report("FAIL", `${url} request failed: ${error.message}`);
    }
  }

  report("INFO", `Completed ${unique.length} page checks: ${warnings.length} warning(s), ${failures.length} failure(s)`);
  if (failures.length) process.exitCode = 1;
}

main().catch((error) => {
  console.error(`[FAIL] Accessibility/performance audit aborted: ${error.message}`);
  process.exitCode = 1;
});
