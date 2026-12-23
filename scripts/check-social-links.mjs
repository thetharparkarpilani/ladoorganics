import { LADO_SOCIAL_LINKS } from "../src/lib/lado-social-links.ts";
const failures = [];
let warnings = 0;
for (const social of LADO_SOCIAL_LINKS) {
  try {
    const response = await fetch(social.href, { method: "HEAD", redirect: "follow", headers: { "user-agent": "LadoOrganicsSocialLinkMonitor/1.0" }, signal: AbortSignal.timeout(10000) });
    if (response.status === 404 || response.status === 410) {
      failures.push(`${social.name}: HTTP ${response.status}`);
      console.error(`[FAIL] ${social.name}: HTTP ${response.status}`);
    } else if (response.status === 401 || response.status === 403 || response.status === 429 || response.status >= 500) {
      warnings++;
      console.warn(`[WARN] ${social.name}: HTTP ${response.status}; platform may block automated checks`);
    } else if (response.status >= 200 && response.status < 400) console.log(`[PASS] ${social.name}: HTTP ${response.status} → ${response.url}`);
    else { warnings++; console.warn(`[WARN] ${social.name}: HTTP ${response.status}`); }
  } catch (error) { warnings++; console.warn(`[WARN] ${social.name}: inconclusive (${error.message})`); }
}
console.log(`Social link health: ${LADO_SOCIAL_LINKS.length} checked, ${warnings} inconclusive, ${failures.length} broken.`);
if (failures.length) process.exitCode = 1;
