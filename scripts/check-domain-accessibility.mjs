import { resolve4, resolve6 } from "node:dns/promises";

const canonical = "https://ladoorganics.in";
const hosts = ["ladoorganics.in", "www.ladoorganics.in"];
const entryPoints = [
  "http://ladoorganics.in/",
  "https://ladoorganics.in/",
  "http://www.ladoorganics.in/",
  "https://www.ladoorganics.in/",
];
const publicPaths = ["/", "/robots.txt", "/sitemap.xml", "/api/health"];
const failures = [];

function report(ok, message) {
  const prefix = ok ? "PASS" : "FAIL";
  console.log(`[${prefix}] ${message}`);
  if (!ok) failures.push(message);
}

async function checkDns(host) {
  try {
    const addresses = await resolve4(host);
    report(addresses.length > 0, `${host} resolves to IPv4: ${addresses.join(", ")}`);
  } catch (error) {
    report(false, `${host} has no usable IPv4 answer: ${error.code || error.message}`);
  }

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
    const response = await fetch(new URL(path, canonical), {
      redirect: "follow",
      headers: { "user-agent": "LadoOrganicsDomainMonitor/1.0" },
      signal: AbortSignal.timeout(15000),
    });
    report(response.status === 200, `${canonical}${path} returned HTTP ${response.status}`);

    if (path === "/api/health" && response.ok) {
      const body = await response.json();
      report(body.status === "ok" && (body.service === undefined || body.service === "lado-organics-web"), "Public health endpoint is healthy and exposes no unexpected service identity");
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
