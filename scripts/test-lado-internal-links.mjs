import assert from "node:assert/strict";
import test from "node:test";
import {
  auditSeoAndLinks,
  autoInsertLadoLinks,
  countNonLadoExternalUrls,
  extractInternalLadoLinks,
  isAllowedLadoInternalHref,
  normalizeToLadoRelativePath,
  parseLadoLinkSegments,
  sanitizeKeepLadoLinks,
} from "../src/lib/lado-internal-links.ts";

test("normalizeToLadoRelativePath allows only safe Lado Organics URLs and paths", () => {
  assert.equal(normalizeToLadoRelativePath("/store/a2-bilona-ghee"), "/store/a2-bilona-ghee");
  assert.equal(normalizeToLadoRelativePath("https://ladoorganics.in/blog/test-post"), "/blog/test-post");
  assert.equal(normalizeToLadoRelativePath("https://www.ladoorganics.in/experiences?tab=1"), "/experiences?tab=1");
  assert.equal(normalizeToLadoRelativePath("ladoorganics.in/our-story"), "/our-story");

  assert.equal(normalizeToLadoRelativePath("https://evil.example/phish"), null);
  assert.equal(normalizeToLadoRelativePath("//evil.example/x"), null);
  assert.equal(normalizeToLadoRelativePath("javascript:alert(1)"), null);
  assert.equal(normalizeToLadoRelativePath("https://ladoorganics.in.evil.com/store"), null);
  assert.equal(normalizeToLadoRelativePath("/admin/orders"), null);
  assert.equal(normalizeToLadoRelativePath("/api/admin/blogs"), null);
  assert.equal(isAllowedLadoInternalHref("/store"), true);
  assert.equal(isAllowedLadoInternalHref("https://amazon.in/dp/123"), false);
});

test("sanitizeKeepLadoLinks preserves Lado links and strips all external URLs", () => {
  const input =
    "Try our [A2 Bilona Ghee](https://ladoorganics.in/store/a2-bilona-ghee) and avoid [spam](https://bad-site.xyz/deal) or wa.me/919999999999 or myshop dot com.";
  const out = sanitizeKeepLadoLinks(input);
  assert.match(out, /\[A2 Bilona Ghee\]\(\/store\/a2-bilona-ghee\)/);
  assert.doesNotMatch(out, /bad-site\.xyz|wa\.me|myshop/);
  assert.match(out, /\[External Link Removed\]/);
  assert.equal(countNonLadoExternalUrls(input), 3);
  assert.equal(countNonLadoExternalUrls("Check https://ladoorganics.in/store/a2-bilona-ghee"), 0);
});

test("parseLadoLinkSegments produces only safe internal link segments", () => {
  const segs = parseLadoLinkSegments(
    "Read [our story](/our-story) and visit https://ladoorganics.in/store/tharparkar-dhoop plus https://evil.com"
  );
  const links = segs.filter((s) => s.kind === "link");
  assert.equal(links.length, 2);
  assert.equal(links[0].href, "/our-story");
  assert.equal(links[1].href, "/store/tharparkar-dhoop");
  const fullText = segs.map((s) => s.text).join("");
  assert.doesNotMatch(fullText, /evil\.com/);
});

test("autoInsertLadoLinks wraps first mentions without double-wrapping headings or links", () => {
  const md = "## A2 Bilona Ghee guide\n\nOur A2 Bilona Ghee and Tharparkar Dhoop come from our Pilani farm.\n\nAlready [A2 Bilona Ghee](/store/a2-bilona-ghee) here.";
  const out = autoInsertLadoLinks(md, 3);
  assert.match(out, /^## A2 Bilona Ghee guide/m);
  assert.match(out, /\[A2 Bilona Ghee\]\(\/store\/a2-bilona-ghee\)/);
  assert.match(out, /\[Tharparkar Dhoop\]\(\/store\/tharparkar-dhoop\)/);
  assert.ok(!out.includes("[["));
  assert.ok(extractInternalLadoLinks(out).includes("/store/a2-bilona-ghee"));
});

test("auditSeoAndLinks scores strong SEO draft higher than thin unlinked draft", () => {
  const weak = auditSeoAndLinks({ title: "Hi", seoTitle: "Hi", seoDescription: "Short", content: "Check https://spam.com", kind: "blog" });
  const strong = auditSeoAndLinks({
    title: "A2 Bilona Ghee Guide from Pilani",
    seoTitle: "A2 Bilona Ghee Guide | Lado Organics Pilani",
    seoDescription: "Learn how our indigenous Tharparkar cattle and wooden mathani Bilona process craft pure A2 Bilona Ghee in Pilani, Rajasthan.",
    content: `${"A2 Bilona Ghee made from Tharparkar cow ghee using wooden mathani in Pilani, Rajasthan. ".repeat(30)} Explore [A2 Bilona Ghee](/store/a2-bilona-ghee) and [Our Story](/our-story).`,
    kind: "blog",
  });
  assert.ok(weak.externalUrlCount === 1);
  assert.ok(strong.score > weak.score + 40);
  assert.ok(strong.internalLinks.length >= 2);
});
