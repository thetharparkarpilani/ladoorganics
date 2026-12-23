import assert from "node:assert/strict";
const base = (process.env.CONNECT_CARD_BASE_URL || "https://ladoorganics.in").replace(/\/$/, "");
const response = await fetch(`${base}/connect`, { redirect: "follow", signal: AbortSignal.timeout(20000) });
assert.equal(response.status, 200, "Connect page must return HTTP 200");
const html = await response.text();
for (const marker of ["Share Lado", "lado-connect-follow-grid", "data-social-platform", "/connect-qr"]) assert.ok(html.toLowerCase().includes(marker.toLowerCase()), `Connect page missing ${marker}`);
for (const href of [
 "https://www.instagram.com/ladoorganics/", "https://www.facebook.com/ladoorganics",
 "https://www.youtube.com/@ladoorganics", "https://www.pinterest.com/ladoorganics/",
 "https://www.threads.com/@ladoorganics", "https://x.com/ladoorganics",
]) assert.ok(html.includes(href), `Missing profile URL: ${href}`);
const metaTags = [...html.matchAll(/<meta\b[^>]*>/gi)].map((match) => match[0]);
const readMeta = (key) => {
  const tag = metaTags.find((entry) => new RegExp(`(?:property|name)=["']${key}["']`, "i").test(entry));
  return tag?.match(/content=["']([^"']+)["']/i)?.[1] || "";
};
assert.ok(readMeta("og:title").includes("Lado Organics"), "Open Graph title should identify Lado Organics");
assert.ok(readMeta("og:description").length > 40, "Open Graph description should provide a useful share invitation");
assert.ok(readMeta("og:image"), "Open Graph image URL is required for link previews");
const ogImageUrl = new URL(readMeta("og:image"), base);
assert.equal(ogImageUrl.pathname, "/connect-card.png", "Open Graph preview must use the Connect Card image route");
const image = await fetch(`${base}/connect-card.png`, { signal: AbortSignal.timeout(20000) });
assert.equal(image.status, 200);
assert.match(image.headers.get("content-type") || "", /image\/png/i);
const landscape = Buffer.from(await image.arrayBuffer());
assert.equal(landscape.subarray(0, 8).toString("hex"), "89504e470d0a1a0a");
assert.equal(landscape.readUInt32BE(16), 1200);
assert.equal(landscape.readUInt32BE(20), 630);
for (const [format, width, height] of [["square", 1080, 1080], ["story", 1080, 1920]]) {
  const result = await fetch(`${base}/connect-card.png?format=${format}`, { signal: AbortSignal.timeout(20000) });
  assert.equal(result.status, 200, `${format} artwork must return HTTP 200`);
  const bytes = Buffer.from(await result.arrayBuffer());
  assert.equal(bytes.subarray(0, 8).toString("hex"), "89504e470d0a1a0a");
  assert.equal(bytes.readUInt32BE(16), width);
  assert.equal(bytes.readUInt32BE(20), height);
}
for (const [format, type] of [["png", /image\/png/i], ["svg", /image\/svg\+xml/i]]) {
  const result = await fetch(`${base}/connect-qr?format=${format}&size=600`, { signal: AbortSignal.timeout(20000) });
  assert.equal(result.status, 200, `${format} QR must return HTTP 200`);
  assert.match(result.headers.get("content-type") || "", type);
  const bytes = Buffer.from(await result.arrayBuffer());
  assert.ok(bytes.length > 100);
  if (format === "png") assert.equal(bytes.subarray(0, 8).toString("hex"), "89504e470d0a1a0a");
  else assert.ok(bytes.toString("utf8").includes("<svg"));
}
console.log(`Connect Card preview checks passed for ${base}: six profile links, 1200×630/1080×1080/1080×1920 artwork, PNG/SVG QR.`);
