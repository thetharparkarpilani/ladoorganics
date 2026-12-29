import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  DAILY_SEO_TOPICS,
  buildDailySkillBlueprints,
  buildPersonalIntelligenceBlogDraft,
  buildPersonalIntelligenceCommunityDraft,
  buildPersonalIntelligenceSocialPack,
  getIstDateKey,
  pickDailyContentTopic,
  resolveAutonomousProvider,
} from "../src/lib/autonomous-daily-helpers.ts";
import { auditSeoAndLinks, countNonLadoExternalUrls } from "../src/lib/lado-internal-links.ts";

// 1. Zero-wait fallback order (Local Gemma stays dormant when offline; Gemini -> Self-Mind)
assert.equal(resolveAutonomousProvider({ localWorkerOnline: true, localQueueDepth: 0, geminiConfigured: true }).selected, "local_gemma");
assert.equal(resolveAutonomousProvider({ localWorkerOnline: false, localQueueDepth: 0, geminiConfigured: true }).selected, "gemini");
assert.equal(resolveAutonomousProvider({ localWorkerOnline: true, localQueueDepth: 4, geminiConfigured: true }).selected, "gemini");
assert.equal(resolveAutonomousProvider({ localWorkerOnline: false, localQueueDepth: 0, geminiConfigured: false }).selected, "self_mind");
assert.equal(resolveAutonomousProvider({ localWorkerOnline: false, localQueueDepth: 0, geminiConfigured: true, geminiBudgetDegraded: true }).selected, "self_mind");

// 2. IST date key format
assert.match(getIstDateKey(new Date("2026-12-29T19:00:00Z")), /^2026-12-30$/);

// 3. Non-repeating topic selection
const first = DAILY_SEO_TOPICS[0];
const picked = pickDailyContentTopic([first.slug, first.title]);
assert.notEqual(picked.key, first.key, "Must rotate away from already-covered topics");

// 4. Personal Intelligence SEO blog draft passes voice + SEO + zero external URLs
const blog = buildPersonalIntelligenceBlogDraft(first, [
  { name: "A2 Bilona Ghee", slug: "a2-bilona-ghee", label: "1 Liter", priceInr: 5000, stockQty: 8 },
]);
assert.ok(blog.voiceAudit.score >= 85, `Expected voice >= 85, got ${blog.voiceAudit.score}: ${blog.voiceAudit.flaggedPhrases.join(", ")}`);
assert.equal(countNonLadoExternalUrls(blog.content_md), 0, "Blog must contain zero external URLs");
const seo = auditSeoAndLinks({
  title: blog.title,
  excerpt: blog.excerpt,
  seoTitle: blog.seo_title,
  seoDescription: blog.seo_description,
  content: blog.content_md,
  kind: "blog",
});
assert.ok(seo.internalLinks.length >= 2, `Expected >= 2 internal Lado links, got ${seo.internalLinks.length}`);
assert.ok(seo.score >= 70, `Expected SEO score >= 70, got ${seo.score} (${seo.tips.join("; ")})`);
assert.equal(blog.faq.length, 2);

// 5. Personal Intelligence community + social pack
const comm = buildPersonalIntelligenceCommunityDraft(first);
assert.ok(comm.voiceAudit.score >= 85, `Expected community voice >= 85, got ${comm.voiceAudit.score}`);
assert.equal(countNonLadoExternalUrls(comm.content), 0);
assert.ok(comm.content.includes("?"), "Community post must end with a question");

const social = buildPersonalIntelligenceSocialPack(first);
assert.equal(social.length, 3);
assert.equal(social[0].platform, "instagram");

// 6. Central AI daily skill blueprints cover core specialists
const skills = buildDailySkillBlueprints({
  dateKey: "2026-12-30",
  outOfStockCount: 1,
  lowStockCount: 2,
  pendingOrders: 3,
  openTickets: 1,
  unapprovedBatches: 0,
  draftBlogs: 1,
  publishedBlogs: 3,
  topCachedQuestions: ["How do you make A2 Bilona Ghee?"],
  ownerEditLessons: ["Keep lines crisp."],
  shortProductCount: 1,
  avgVoiceScore: 88,
  activeKeywordsMissing: ["zero charcoal dhoop", "Bhunga mud house stay"],
  nextTopic: picked,
});
assert.ok(skills.length >= 6);
assert.ok(skills.some((s) => s.agentKey === "central-manager"));
assert.ok(skills.some((s) => s.agentKey === "seo-manager"));
assert.ok(skills.some((s) => s.agentKey === "marketing-manager"));

// 7. Vercel cron runs daily learning every day
const vercel = JSON.parse(readFileSync("vercel.json", "utf8"));
const learnCron = vercel.crons.find((c) => c.path === "/api/internal/ai/learn");
assert.equal(learnCron?.schedule, "0 2 * * *", "AI learning cron must run daily");

console.log(`Autonomous daily engine checks passed (voice blog=${blog.voiceAudit.score}, seo=${seo.score}, skills=${skills.length}).`);
