/**
 * Pure zero-API deterministic handlers for the 8 platform-expansion agents:
 * herd-erp-manager, blog-editorial-manager, community-moderator,
 * stays-hospitality-manager, gau-seva-steward, loyalty-growth-manager,
 * knowledge-librarian, security-audit-monitor.
 *
 * Strictly zero database, network, environment, or AI-provider imports.
 */
import {
  ageDays,
  daysUntil,
  inr,
  makeResult,
  num,
  pct,
  rows,
  str,
  type AgentTaskInput,
  type AgentTaskResult,
} from "./shared.ts";

function runHerdErpManager(input: AgentTaskInput): AgentTaskResult {
  const cattle = rows(input.context, "herd_cattle_summary");
  const milk = rows(input.context, "milk_yield_windows");
  const batches = rows(input.context, "bilona_batch_records");

  const totalCattle = cattle.reduce((sum, r) => sum + num(r.cattle_count), 0);
  const lactating = cattle
    .filter((r) => /active|milking|lactating/i.test(str(r, "status")))
    .reduce((sum, r) => sum + num(r.cattle_count), 0);
  const healthFlags = cattle.reduce((sum, r) => sum + num(r.with_health_notes), 0);

  const milk7d = milk.find((r) => str(r, "window_key") === "last_7d");
  const milkPrev7d = milk.find((r) => str(r, "window_key") === "prev_7d");
  const litres7d = num(milk7d?.total_litres);
  const litresPrev = num(milkPrev7d?.total_litres);
  const avgFat7d = num(milk7d?.avg_fat_percent);
  const deltaPct = litresPrev > 0 ? Math.round(((litres7d - litresPrev) / litresPrev) * 100) : null;

  const unusualYields: string[] = [];
  const marginLines: string[] = [];
  for (const b of batches) {
    const ml = num(b.milk_litres);
    const gl = num(b.ghee_litres);
    const jars = num(b.jar_count);
    const ratio = gl > 0 ? ml / gl : 0;
    const totalCost = num(b.milk_cost_inr) + num(b.packaging_cost_inr) + num(b.labour_fuel_cost_inr) + num(b.shipping_avg_inr) * jars;
    const unitCost = jars > 0 ? totalCost / jars : 0;
    const sellPrice = num(b.selling_price_per_jar_inr);
    if (ratio > 0 && (ratio < 22 || ratio > 38)) {
      unusualYields.push(`${str(b, "batch_code")}: ${ratio.toFixed(1)} L/L ghee`);
    }
    if (jars > 0) {
      marginLines.push(
        `- ${str(b, "batch_code")}: ${ml}L milk -> ${gl}L ghee (${jars} jars), unit cost ${inr(unitCost)} vs price ${inr(sellPrice)}`
      );
    }
  }

  const summary = `Herd & ERP: ${totalCattle} cattle (${lactating} active/milking); 7d milk ${litres7d.toFixed(1)}L${deltaPct !== null ? ` (${deltaPct >= 0 ? "+" : ""}${deltaPct}% vs prior 7d)` : ""}; ${batches.length} Bilona batch(es)${unusualYields.length ? `; ${unusualYields.length} yield variance flag(s)` : ""}.`;
  const analysisLines = [
    `Cattle status rows: ${cattle.length ? cattle.map((r) => `${str(r, "status")}=${num(r.cattle_count)}`).join(", ") : "none recorded"}`,
    `Cattle with health notes logged: ${healthFlags}`,
    `7d milk yield: ${litres7d.toFixed(1)}L (${num(milk7d?.log_count)} logs, avg fat ${avgFat7d > 0 ? avgFat7d.toFixed(2) + "%" : "not recorded"})`,
    `Prior 7d milk yield: ${litresPrev.toFixed(1)}L`,
    ...(unusualYields.length ? [`Yield variance outside 22-38 L/L: ${unusualYields.join("; ")}`] : []),
    ...(marginLines.length ? ["Recent Bilona batch unit economics:", ...marginLines] : ["No Bilona batches recorded yet."]),
  ];
  const recommendations: string[] = [];
  if (totalCattle === 0) recommendations.push("Add indigenous Tharparkar herd records in /admin/erp so yield per animal can be tracked.");
  if (litres7d === 0) recommendations.push("Record morning and evening milk logs in /admin/erp to establish a 7-day baseline.");
  if (unusualYields.length) recommendations.push("Double-check milk and ghee yield entries flagged outside the 22-38 L/L Bilona band.");
  if (healthFlags > 0) recommendations.push(`Review the ${healthFlags} cattle profile(s) carrying health notes during morning rounds.`);
  if (!recommendations.length) recommendations.push("Continue daily morning/evening milk logging and keep batch cost fields populated.");

  return makeResult(
    summary,
    analysisLines.join("\n"),
    `Herd & Bilona ERP Recap\n- Active/milking cattle: ${lactating} of ${totalCattle}\n- 7-day milk yield: ${litres7d.toFixed(1)}L\n- Recent Bilona batches reviewed: ${batches.length}`,
    recommendations,
    totalCattle === 0 || batches.length === 0 ? ["Live cattle or Bilona batch rows are sparse; add records in /admin/erp."] : []
  );
}

function runBlogEditorialManager(input: AgentTaskInput, now: number): AgentTaskResult {
  const posts = rows(input.context, "blog_editorial_rows");
  const toolRuns = rows(input.context, "editorial_tool_runs");

  const published = posts.filter((p) => str(p, "status") === "published");
  const drafts = posts.filter((p) => str(p, "status") === "draft");
  const missingSeo = posts.filter((p) => !str(p, "seo_title") || !str(p, "seo_description"));
  const missingFaq = published.filter((p) => num(p.faq_count) === 0);
  const missingSources = published.filter((p) => num(p.source_count) === 0);
  const thinDrafts = drafts.filter((p) => num(p.content_len) < 800);
  const staleDrafts = drafts.filter((p) => ageDays(p.updated_at, now) >= 7);

  const failedRuns = toolRuns
    .filter((r) => str(r, "status") === "failed")
    .reduce((sum, r) => sum + num(r.run_count), 0);
  const completedRuns = toolRuns
    .filter((r) => str(r, "status") === "completed" || str(r, "status") === "executed")
    .reduce((sum, r) => sum + num(r.run_count), 0);

  const summary = `Editorial audit: ${published.length} published, ${drafts.length} draft(s); ${missingSeo.length} missing SEO meta; ${missingFaq.length} published without FAQ; ${staleDrafts.length} stale draft(s) >=7d; AI runs ${completedRuns} ok / ${failedRuns} failed.`;
  const analysisLines = [
    `Published posts: ${published.length}`,
    `Draft posts: ${drafts.length} (${thinDrafts.length} short <800 chars, ${staleDrafts.length} stale >=7d)`,
    `Missing SEO title or description: ${missingSeo.length ? missingSeo.map((p) => str(p, "slug")).join(", ") : "none"}`,
    `Published without FAQ entries: ${missingFaq.length ? missingFaq.map((p) => str(p, "slug")).join(", ") : "none"}`,
    `Published without sources: ${missingSources.length ? missingSources.map((p) => str(p, "slug")).join(", ") : "none"}`,
    `Editorial AI tool runs (30d): ${toolRuns.length ? toolRuns.map((r) => `${str(r, "tool_name")}/${str(r, "status")}=${num(r.run_count)}`).join(", ") : "none"}`,
  ];
  const recommendations: string[] = [];
  if (missingSeo.length) recommendations.push(`Complete seo_title and seo_description on ${missingSeo.length} post(s) in /admin/blogs before publishing.`);
  if (missingFaq.length) recommendations.push("Add concise FAQ pairs on published guides to qualify for Google rich-result discovery.");
  if (staleDrafts.length) recommendations.push(`Review ${staleDrafts.length} draft(s) waiting over 7 days for owner publish approval.`);
  if (failedRuns > 0) recommendations.push(`Inspect ${failedRuns} failed editorial AI tool run(s) to check provider quotas or prompts.`);
  if (!recommendations.length) recommendations.push("Blog metadata, FAQs, and draft pipeline are healthy; keep publishing only after owner review.");

  return makeResult(
    summary,
    analysisLines.join("\n"),
    `Blog Editorial Queue\n- Ready drafts awaiting review: ${drafts.length}\n- SEO meta gaps: ${missingSeo.length}\n- Published guides missing FAQ: ${missingFaq.length}`,
    recommendations,
    posts.length === 0 ? ["No blog posts found in blog_posts."] : []
  );
}

function runCommunityModerator(input: AgentTaskInput): AgentTaskResult {
  const posts = rows(input.context, "community_post_aggregates");
  const comments = rows(input.context, "community_comment_aggregates");
  const reports = rows(input.context, "community_report_aggregates");
  const reviews = rows(input.context, "review_aggregates");

  const pendingPosts = posts.filter((p) => str(p, "status") === "pending").reduce((s, r) => s + num(r.post_count), 0);
  const approvedPosts = posts.filter((p) => str(p, "status") === "approved" || str(p, "status") === "published").reduce((s, r) => s + num(r.post_count), 0);
  const pendingComments = comments.filter((c) => str(c, "status") === "pending").reduce((s, r) => s + num(r.comment_count), 0);
  const totalReports = reports.reduce((s, r) => s + num(r.report_count), 0);
  const unapprovedReviews = reviews.filter((r) => r.is_approved === false).reduce((s, r) => s + num(r.review_count), 0);
  const totalReviews = reviews.reduce((s, r) => s + num(r.review_count), 0);

  const summary = `Community & Reviews: ${pendingPosts} pending post(s), ${pendingComments} pending comment(s), ${totalReports} report(s), ${unapprovedReviews} unapproved review(s) (${approvedPosts} live posts, ${totalReviews} total reviews).`;
  const analysisLines = [
    `Community posts by status: ${posts.length ? posts.map((p) => `${str(p, "status")}=${num(p.post_count)} (likes=${num(p.total_likes)}, comments=${num(p.total_comments)})`).join(", ") : "none"}`,
    `Comments by status: ${comments.length ? comments.map((c) => `${str(c, "status")}=${num(c.comment_count)}`).join(", ") : "none"}`,
    `Reports by reason: ${reports.length ? reports.map((r) => `${str(r, "reason")}=${num(r.report_count)}`).join(", ") : "none"}`,
    `Product reviews: ${reviews.length ? reviews.map((r) => `${str(r, "product_slug")} (${r.is_approved ? "approved" : "pending"}): ${num(r.review_count)} avg ${num(r.avg_rating).toFixed(1)}/5`).join("; ") : "none"}`,
  ];
  const recommendations: string[] = [];
  if (totalReports > 0) recommendations.push(`Prioritize reviewing ${totalReports} reported community item(s) in /admin/community.`);
  if (pendingPosts > 0) recommendations.push(`Read and edit/approve ${pendingPosts} pending community post(s) in /admin/community.`);
  if (unapprovedReviews > 0) recommendations.push(`Moderate ${unapprovedReviews} pending product review(s) after verifying purchase authenticity.`);
  if (!recommendations.length) recommendations.push("No pending moderation queue items; keep member privacy masked in reports.");

  return makeResult(
    summary,
    analysisLines.join("\n"),
    `Community Moderation Digest\n- Pending posts: ${pendingPosts}\n- Pending comments: ${pendingComments}\n- Abuse reports: ${totalReports}\n- Unapproved reviews: ${unapprovedReviews}`,
    recommendations
  );
}

function runStaysHospitalityManager(input: AgentTaskInput, now: number): AgentTaskResult {
  const bookings = rows(input.context, "stay_bookings");
  const bhunga = rows(input.context, "bhunga_stay_aggregates");

  const pending = bookings.filter((b) => str(b, "status") === "pending");
  const confirmed = bookings.filter((b) => str(b, "status") === "confirmed");
  const upcoming14d = bookings.filter((b) => {
    const d = daysUntil(b.check_in, now);
    return d !== null && d >= 0 && d <= 14 && !/cancel|expired/i.test(str(b, "status"));
  });
  const expiringHolds = pending.filter((b) => {
    const d = daysUntil(b.expires_at, now);
    return d !== null && d >= 0 && d <= 1;
  });
  const expiredHolds = pending.filter((b) => {
    const d = daysUntil(b.expires_at, now);
    return d !== null && d < 0;
  });
  const grossConfirmed = confirmed.reduce((s, b) => s + num(b.total_amount_inr), 0);
  const totalNights = bookings.filter((b) => !/cancel|expired/i.test(str(b, "status"))).reduce((s, b) => s + num(b.nights_count), 0);
  const legacyCount = bhunga.reduce((s, b) => s + num(b.booking_count), 0);

  const summary = `Bhunga Stays: ${confirmed.length} confirmed (${inr(grossConfirmed)} gross), ${pending.length} pending (${expiringHolds.length} expiring <=24h${expiredHolds.length ? `, ${expiredHolds.length} past expiry` : ""}), ${upcoming14d.length} arrival(s) in next 14d, ${totalNights} booked night(s).`;
  const analysisLines = [
    `Bookings loaded (no guest PII): ${bookings.length}`,
    `Upcoming check-ins (<=14d): ${upcoming14d.length ? upcoming14d.map((b) => `${str(b, "stay_slug")} ${str(b, "check_in").slice(0, 10)} (${num(b.guests_count)} guests, ${str(b, "status")})`).join("; ") : "none"}`,
    `Expiring pending holds (<=24h): ${expiringHolds.length} (already past expiry: ${expiredHolds.length})`,
    `Legacy bhunga_bookings rows: ${legacyCount}`,
  ];
  const recommendations: string[] = [];
  if (expiringHolds.length) recommendations.push(`Review ${expiringHolds.length} pending stay hold(s) expiring within 24 hours in /admin/bookings.`);
  if (upcoming14d.length) recommendations.push(`Confirm mud-house readiness, meals, and farm-tour slots for ${upcoming14d.length} upcoming arrival(s).`);
  if (!bookings.length) recommendations.push("No active stay bookings found; verify booking availability calendar on /experiences.");

  return makeResult(
    summary,
    analysisLines.join("\n"),
    `Hospitality Readiness Brief\n- Confirmed stays: ${confirmed.length}\n- Pending holds: ${pending.length}\n- Arrivals in next 14 days: ${upcoming14d.length}`,
    recommendations
  );
}

function runGauSevaSteward(input: AgentTaskInput): AgentTaskResult {
  const cows = rows(input.context, "cow_profile_summary");
  const seva = rows(input.context, "sponsorship_aggregates");

  const totalCows = cows.reduce((s, c) => s + num(c.cow_count), 0);
  const sponsorable = cows.filter((c) => c.is_sponsorable === true).reduce((s, c) => s + num(c.cow_count), 0);
  const totalPledged = seva.reduce((s, r) => s + num(r.total_inr), 0);
  const activeCount = seva.filter((r) => /active|paid|confirmed/i.test(str(r, "status"))).reduce((s, r) => s + num(r.seva_count), 0);
  const pendingCount = seva.filter((r) => /pending/i.test(str(r, "status"))).reduce((s, r) => s + num(r.seva_count), 0);
  const generalCount = seva.filter((r) => /general/i.test(str(r, "calf_label"))).reduce((s, r) => s + num(r.seva_count), 0);

  const summary = `Gau Seva: ${sponsorable}/${totalCows} sponsorable cow profile(s); ${activeCount} active/paid and ${pendingCount} pending sponsorship(s) (${inr(totalPledged)} gross recorded; ${generalCount} general Gau Seva).`;
  const analysisLines = [
    `Cow profiles: ${totalCows} total (${sponsorable} marked sponsorable)`,
    `Sponsorship breakdown (no sponsor PII): ${seva.length ? seva.map((r) => `${str(r, "plan_type")}/${str(r, "status")}/${str(r, "calf_label")}=${num(r.seva_count)} (${inr(num(r.total_inr))})`).join("; ") : "none recorded"}`,
  ];
  const recommendations: string[] = [];
  if (pendingCount > 0) recommendations.push(`Reconcile ${pendingCount} pending Gau Seva sponsorship(s) in /admin/sponsorships.`);
  if (sponsorable === 0) recommendations.push("Mark eligible Tharparkar cow profiles as sponsorable to keep Gau Seva listings accurate.");
  if (!recommendations.length) recommendations.push("Keep monthly fodder/care transparency updates fresh on /knowledge#gau-seva.");

  return makeResult(
    summary,
    analysisLines.join("\n"),
    `Gau Seva Stewardship Summary\n- Sponsorable profiles: ${sponsorable} of ${totalCows}\n- Active/paid sponsorships: ${activeCount}\n- Pending sponsorships: ${pendingCount}\n- Gross recorded: ${inr(totalPledged)}`,
    recommendations
  );
}

function runLoyaltyGrowthManager(input: AgentTaskInput, now: number): AgentTaskResult {
  const coupons = rows(input.context, "coupon_rows");
  const redemptions = rows(input.context, "redemption_totals");
  const referrals = rows(input.context, "referral_aggregates");
  const ledger = rows(input.context, "loyalty_ledger_aggregates");

  const active = coupons.filter((c) => c.is_active === true);
  const expiring7d = active.filter((c) => {
    const d = daysUntil(c.expires_at, now);
    return d !== null && d >= 0 && d <= 7;
  });
  const nearCap = active.filter((c) => {
    const max = num(c.max_uses);
    return max > 0 && pct(num(c.uses_count), max) >= 80;
  });
  const totalRedemptions = num(redemptions[0]?.total_redemptions);
  const totalReferrals = referrals.reduce((s, r) => s + num(r.referral_count), 0);
  const refCredited = referrals.filter((r) => /credited|completed/i.test(str(r, "status"))).reduce((s, r) => s + num(r.referral_count), 0);
  const netPoints = ledger.reduce((s, r) => s + num(r.total_points), 0);

  const summary = `Rewards & Coupons: ${active.length}/${coupons.length} active coupon(s) (${expiring7d.length} expiring <=7d, ${nearCap.length} >=80% cap); ${totalRedemptions} redemption(s); ${refCredited}/${totalReferrals} referrals credited; net ledger ${netPoints} pts.`;
  const analysisLines = [
    `Coupons: ${coupons.length ? coupons.map((c) => `${str(c, "code")} (${c.is_active ? "active" : "paused"}, ${num(c.uses_count)}/${num(c.max_uses) || "∞"}, ${str(c, "reward_type")})`).join("; ") : "none"}`,
    `Expiring <=7d: ${expiring7d.length ? expiring7d.map((c) => str(c, "code")).join(", ") : "none"}`,
    `Near cap (>=80%): ${nearCap.length ? nearCap.map((c) => str(c, "code")).join(", ") : "none"}`,
    `Referrals: ${referrals.length ? referrals.map((r) => `${str(r, "status")}=${num(r.referral_count)} (${num(r.points_sum)} pts)`).join(", ") : "none"}`,
    `Loyalty ledger: ${ledger.length ? ledger.map((l) => `${str(l, "transaction_type")}=${num(l.total_points)} pts (${num(l.tx_count)} tx)`).join(", ") : "none"}`,
  ];
  const recommendations: string[] = [];
  if (expiring7d.length) recommendations.push(`Decide whether to renew or sunset coupon(s) expiring within 7 days: ${expiring7d.map((c) => str(c, "code")).join(", ")}.`);
  if (nearCap.length) recommendations.push(`Review usage cap before checkout rejections hit: ${nearCap.map((c) => str(c, "code")).join(", ")}.`);
  if (!recommendations.length) recommendations.push("Coupon inventory and loyalty balances look balanced; audit discount margin before launching new codes.");

  return makeResult(
    summary,
    analysisLines.join("\n"),
    `Retention & Coupon Brief\n- Active coupons: ${active.length}\n- Expiring <=7d: ${expiring7d.length}\n- Total redemptions: ${totalRedemptions}\n- Referrals credited: ${refCredited}/${totalReferrals}\n- Net loyalty points: ${netPoints}`,
    recommendations
  );
}

function runKnowledgeLibrarian(input: AgentTaskInput): AgentTaskResult {
  const docs = rows(input.context, "knowledge_doc_aggregates");
  const workflows = rows(input.context, "knowledge_workflow_aggregates");
  const memories = rows(input.context, "memory_aggregates");
  const skills = rows(input.context, "skill_aggregates");
  const qaCache = rows(input.context, "qa_cache_aggregates");

  const totalDocs = docs.reduce((s, d) => s + num(d.doc_count), 0);
  const unsyncedDocs = docs.filter((d) => d.sync_to_ai === false).reduce((s, d) => s + num(d.doc_count), 0);
  const totalWf = workflows.reduce((s, w) => s + num(w.wf_count), 0);
  const enabledWf = workflows.filter((w) => w.enabled === true).reduce((s, w) => s + num(w.wf_count), 0);
  const activeMemories = memories.filter((m) => str(m, "status") === "active").reduce((s, m) => s + num(m.mem_count), 0);
  const activeSkills = skills.filter((k) => str(k, "status") === "active").reduce((s, k) => s + num(k.skill_count), 0);
  const cacheRow = qaCache[0];
  const cacheHits = num(cacheRow?.total_hits);
  const posFb = num(cacheRow?.positive_fb);
  const negFb = num(cacheRow?.negative_fb);

  const summary = `Knowledge & AI Brain: ${totalDocs} doc(s) (${unsyncedDocs} not AI-synced), ${enabledWf}/${totalWf} workflow(s) enabled, ${activeSkills} active evolved skill(s), ${activeMemories} memory note(s), ${cacheHits} QA cache hit(s) (+${posFb}/-${negFb}).`;
  const analysisLines = [
    `Docs by folder/status: ${docs.length ? docs.map((d) => `${str(d, "folder")}/${str(d, "status")}=${num(d.doc_count)}`).join(", ") : "none"}`,
    `Workflows: ${enabledWf} enabled of ${totalWf}`,
    `Active evolved skills: ${activeSkills} across ${new Set(skills.map((s) => str(s, "agent_key"))).size} agent(s)`,
    `QA Cache: ${num(cacheRow?.active_entries)} active entries, ${cacheHits} total hits, feedback +${posFb}/-${negFb}`,
  ];
  const recommendations: string[] = [];
  if (negFb > posFb && negFb > 0) recommendations.push("Review downvoted QA cache entries in Admin AI Knowledge before they serve stale answers.");
  if (unsyncedDocs > 0) recommendations.push(`Verify whether the ${unsyncedDocs} unsynced Knowledge Hub doc(s) should be marked sync_to_ai.`);
  if (!recommendations.length) recommendations.push("Knowledge Hub, skills, and QA cache are healthy; promote top-rated answers into verified knowledge.");

  return makeResult(
    summary,
    analysisLines.join("\n"),
    `Knowledge Library Snapshot\n- Docs: ${totalDocs}\n- Workflows enabled: ${enabledWf}/${totalWf}\n- Evolved skills: ${activeSkills}\n- Memory notes: ${activeMemories}\n- QA cache hits: ${cacheHits}`,
    recommendations
  );
}

function runSecurityAuditMonitor(input: AgentTaskInput): AgentTaskResult {
  const outbox = rows(input.context, "outbox_aggregates");
  const events = rows(input.context, "central_event_aggregates");
  const automations = rows(input.context, "automation_run_aggregates");
  const proposals = rows(input.context, "upgrade_proposal_aggregates");
  const audits = rows(input.context, "audit_action_aggregates");

  const outboxFailed = outbox.filter((o) => /failed|dead/i.test(str(o, "status"))).reduce((s, o) => s + num(o.msg_count), 0);
  const outboxQueued = outbox.filter((o) => /queued|pending|retry|processing/i.test(str(o, "status"))).reduce((s, o) => s + num(o.msg_count), 0);
  const unackedHigh = events.filter((e) => e.unacked === true && /critical|error|warning/i.test(str(e, "severity"))).reduce((s, e) => s + num(e.evt_count), 0);
  const autoFailed = automations.filter((a) => /failed|error/i.test(str(a, "status"))).reduce((s, a) => s + num(a.run_count), 0);
  const autoOk = automations.filter((a) => /completed|success/i.test(str(a, "status"))).reduce((s, a) => s + num(a.run_count), 0);
  const pendingProps = proposals.filter((p) => /pending|proposed|open/i.test(str(p, "status"))).reduce((s, p) => s + num(p.prop_count), 0);
  const auditTotal = audits.reduce((s, a) => s + num(a.action_count), 0);

  const summary = `Security & Delivery: ${outboxFailed} failed outbox, ${outboxQueued} queued outbox; ${unackedHigh} unacked warning/error event(s); automations ${autoOk} ok / ${autoFailed} failed (7d); ${pendingProps} pending upgrade proposal(s); ${auditTotal} audit action(s) (7d).`;
  const analysisLines = [
    `Notification outbox: ${outbox.length ? outbox.map((o) => `${str(o, "channel")}/${str(o, "status")}=${num(o.msg_count)}`).join(", ") : "empty"}`,
    `Central AI events: ${events.length ? events.map((e) => `${str(e, "severity")}(${e.unacked ? "unacked" : "acked"})=${num(e.evt_count)}`).join(", ") : "none"}`,
    `Automation runs (7d): ${automations.length ? automations.map((a) => `${str(a, "status")}=${num(a.run_count)}`).join(", ") : "none"}`,
    `Upgrade proposals: ${proposals.length ? proposals.map((p) => `${str(p, "status")}=${num(p.prop_count)}`).join(", ") : "none"}`,
    `Top audit actions (7d): ${audits.length ? audits.slice(0, 6).map((a) => `${str(a, "action")}=${num(a.action_count)}`).join(", ") : "none"}`,
  ];
  const recommendations: string[] = [];
  if (outboxFailed > 0) recommendations.push(`Inspect ${outboxFailed} failed notification outbox delivery item(s) for SMTP/provider errors.`);
  if (unackedHigh > 0) recommendations.push(`Review and acknowledge ${unackedHigh} warning/critical event(s) in Mission Control.`);
  if (autoFailed > 0) recommendations.push(`Check ${autoFailed} failed automation run(s) from the past 7 days.`);
  if (pendingProps > 0) recommendations.push(`Review ${pendingProps} pending AI upgrade proposal(s) before applying any change.`);
  if (!recommendations.length) recommendations.push("Delivery queues, automation runs, and security events look clean.");

  return makeResult(
    summary,
    analysisLines.join("\n"),
    `Security & Delivery Digest\n- Failed outbox: ${outboxFailed}\n- Unacked warnings/errors: ${unackedHigh}\n- Automations (7d): ${autoOk} ok / ${autoFailed} failed\n- Audit actions (7d): ${auditTotal}`,
    recommendations
  );
}

export function runPlatformAgent(input: AgentTaskInput, now = Date.now()): AgentTaskResult | null {
  switch (input.agentKey) {
    case "herd-erp-manager":
      return runHerdErpManager(input);
    case "blog-editorial-manager":
      return runBlogEditorialManager(input, now);
    case "community-moderator":
      return runCommunityModerator(input);
    case "stays-hospitality-manager":
      return runStaysHospitalityManager(input, now);
    case "gau-seva-steward":
      return runGauSevaSteward(input);
    case "loyalty-growth-manager":
      return runLoyaltyGrowthManager(input, now);
    case "knowledge-librarian":
      return runKnowledgeLibrarian(input);
    case "security-audit-monitor":
      return runSecurityAuditMonitor(input);
    default:
      return null;
  }
}
