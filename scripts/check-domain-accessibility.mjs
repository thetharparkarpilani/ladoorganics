import { resolve4, resolve6 } from "node:dns/promises";

const canonical = "https://ladoorganics.in";
const hosts = ["ladoorganics.in", "www.ladoorganics.in"];
const entryPoints = [
  "http://ladoorganics.in/",
  "https://ladoorganics.in/",
  "http://www.ladoorganics.in/",
  "https://www.ladoorganics.in/",
];
const publicPaths = ["/", "/store", "/our-story", "/knowledge", "/contact", "/experience-3d", "/robots.txt", "/sitemap.xml", "/api/health"];
const dnsResolvers = [
  { name: "Google Public DNS", endpoint: "https://dns.google/resolve" },
  { name: "Cloudflare DNS", endpoint: "https://cloudflare-dns.com/dns-query" },
];
const failures = [];

function report(ok, message) {
  const prefix = ok ? "PASS" : "FAIL";
  console.log(`[${prefix}] ${message}`);
  if (!ok) failures.push(message);
}

async function checkPublicResolver(host, resolver) {
  try {
    const endpoint = new URL(resolver.endpoint);
    endpoint.searchParams.set("name", host);
    endpoint.searchParams.set("type", "A");
    const response = await fetch(endpoint, {
      headers: { accept: "application/dns-json" },
      signal: AbortSignal.timeout(10000),
    });
    const body = await response.json();
    const answers = Array.isArray(body.Answer) ? body.Answer.filter((answer) => answer.type === 1) : [];
    report(response.ok && body.Status === 0 && answers.length > 0,
      `${resolver.name} resolves ${host}: ${answers.map((answer) => answer.data).join(", ") || "no A answer"}`);
  } catch (error) {
    report(false, `${resolver.name} DNS lookup for ${host} failed: ${error.message}`);
  }
}

async function checkDns(host) {
  try {
    const addresses = await resolve4(host);
    report(addresses.length > 0, `${host} resolves to IPv4: ${addresses.join(", ")}`);
  } catch (error) {
    report(false, `${host} has no usable IPv4 answer: ${error.code || error.message}`);
  }

  await Promise.all(dnsResolvers.map((resolver) => checkPublicResolver(host, resolver)));

  try {
    const addresses = await resolve6(host);
    console.log(`[INFO] ${host} IPv6: ${addresses.join(", ")}`);
  } catch (error) {
    if (error.code !== "ENODATA" && error.code !== "ENOTFOUND") {
      report(false, `${host} IPv6 lookup failed: ${error.code || error.message}`);
    } else {
      console.log(`[INFO] ${host} has no published IPv6 address`);
    }
  }
}

async function followRedirects(startUrl) {
  let current = new URL(startUrl);
  const chain = [];

  for (let hop = 0; hop <= 5; hop += 1) {
    const response = await fetch(current, {
      method: "GET",
      redirect: "manual",
      headers: { "user-agent": "LadoOrganicsDomainMonitor/1.0" },
      signal: AbortSignal.timeout(15000),
    });
    chain.push({ url: current.href, status: response.status });

    if (![301, 302, 303, 307, 308].includes(response.status)) {
      return { finalUrl: current.href, status: response.status, chain };
    }

    const location = response.headers.get("location");
    if (!location) throw new Error(`HTTP ${response.status} did not include a Location header`);
    current = new URL(location, current);
  }

  throw new Error("Redirect chain exceeded five hops");
}

async function checkEntryPoint(url) {
  try {
    const result = await followRedirects(url);
    const final = new URL(result.finalUrl);
    const expected = new URL(canonical);
    const correct = result.status === 200 && final.origin === expected.origin && final.pathname === "/";
    report(
      correct,
      `${url} → ${result.finalUrl} (HTTP ${result.status}; ${result.chain.map((hop) => hop.status).join(" → ")})`
    );
  } catch (error) {
    report(false, `${url} failed: ${error.message}`);
  }
}

async function checkPublicPath(path) {
  try {
    const started = Date.now();
    const response = await fetch(new URL(path, canonical), {
      redirect: "follow",
      headers: { "user-agent": "LadoOrganicsDomainMonitor/1.0" },
      signal: AbortSignal.timeout(15000),
    });
    report(response.status === 200, `${canonical}${path} returned HTTP ${response.status}`);
    console.log(`[INFO] ${path} response time: ${Date.now() - started} ms`);

    if (path === "/" && response.ok) {
      for (const [header, expected] of [
        ["strict-transport-security", null],
        ["content-security-policy", null],
        ["x-content-type-options", "nosniff"],
        ["x-frame-options", "DENY"],
      ]) {
        const value = response.headers.get(header);
        report(Boolean(value) && (expected === null || value.toLowerCase() === expected.toLowerCase()),
          `Homepage security header ${header}: ${value || "missing"}`);
      }
      await response.text();
    } else if (path === "/api/health" && response.ok) {
      const body = await response.json();
      report(body.status === "ok" && (body.service === undefined || body.service === "lado-organics-web"), "Public health endpoint is healthy and exposes no unexpected service identity");
    } else if (path === "/robots.txt" && response.ok) {
      const body = await response.text();
      report(body.includes(`${canonical}/sitemap.xml`), "robots.txt advertises the canonical sitemap URL");
    } else if (path === "/sitemap.xml" && response.ok) {
      const body = await response.text();
      report(body.includes(`<loc>${canonical}/</loc>`), "sitemap.xml contains the canonical homepage URL");
      report(!body.includes("ladoorganics.vercel.app"), "sitemap.xml does not leak the staging hostname");
    } else if (response.ok) {
      await response.arrayBuffer();
    }
  } catch (error) {
    report(false, `${canonical}${path} failed: ${error.message}`);
  }
}

console.log("Lado Organics domain accessibility check");
console.log(`Canonical origin: ${canonical}`);

await Promise.all(hosts.map(checkDns));
await Promise.all(entryPoints.map(checkEntryPoint));
await Promise.all(publicPaths.map(checkPublicPath));

if (failures.length > 0) {
  console.error(`\nDomain monitor found ${failures.length} failure(s).`);
  process.exitCode = 1;
} else {
  console.log("\nAll domain accessibility checks passed.");
}
