import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { evaluateLadoAgentTask } from "../src/lib/lado-agent-rules.ts";

const NOW = Date.parse("2026-12-25T12:00:00Z");

// Ensure zero external network / AI imports inside src/lib/agents/*
for (const file of [
  "src/lib/agents/shared.ts",
  "src/lib/agents/commerce-agents.ts",
  "src/lib/agents/growth-agents.ts",
  "src/lib/agents/care-ops-agents.ts",
  "src/lib/agents/platform-agents.ts",
  "src/lib/lado-agent-rules.ts",
]) {
  const src = await readFile(new URL("../" + file, import.meta.url), "utf8");
  assert.doesNotMatch(src, /@google\/genai|openai|fetch\(|from ["']node:http|from ["']node:https|@\/lib\/db|@\/lib\/gemini/, `forbidden external dependency in ${file}`);
}

const run = (agentKey, context, instruction = "Daily audit") =>
  evaluateLadoAgentTask({ agentKey, agentName: agentKey, title: "Test " + agentKey, instruction, context }, NOW);

// 1. central-manager
const central = run("central-manager", {
  agent_status: [{ agent_key: "order-manager", enabled: true, runtime_ready: true }],
  task_status: [{ status: "failed", count: 1 }],
  order_status: [{ status: "pending_confirmation", count: 2 }],
  inventory_summary: [{ out_of_stock: 1, low_stock: 2 }],
  returns_status: [{ status: "requested", count: 1 }],
  batch_status: [{ unapproved_batches: 1 }],
});
assert.match(central.summary, /Business pulse \d+\/100/);
assert.equal(central.proposed_subtasks.length, 4);
assert.match(central.analysis, /\[P0\] 1 variant\(s\) out of stock/);

// 2. order-manager
const orders = run("order-manager", {
  recent_orders: [
    { order_number: "LO-101", status: "pending_confirmation", total_inr: 6000, payment_method: "manual_upi", payment_status: "awaiting_manual_payment", created_at: "2026-12-22T12:00:00Z" },
    { order_number: "LO-102", status: "delivered", total_inr: 1500, payment_method: "cash_on_delivery", created_at: "2026-12-20T12:00:00Z" },
  ],
});
assert.match(orders.summary, /1 high-risk/);
assert.match(orders.draft, /LO-101/);
assert.match(orders.analysis, /upi_unverified/);

// 3. inventory-manager
const inv = run("inventory-manager", {
  inventory: [
    { name_en: "A2 Bilona Ghee", label: "500ml", sku: "GHEE-500", stock_qty: 0, daily_sales_rate: 2 },
    { name_en: "Tharparkar Dhoop", label: "Box", sku: "DHUP-1", stock_qty: 2 },
    { name_en: "Pure Kechua Khad", label: "5kg", sku: "KHAD-5", stock_qty: 4 },
  ],
});
assert.match(inv.summary, /1 out of stock; 1 critical \(1–2\); 1 low stock \(3–5\)/);
assert.match(inv.analysis, /suggested batch=42 units/);

// 4. shipping-manager
const ship = run("shipping-manager", {
  fulfilment_status: [{ status: "paid", order_count: 3 }, { status: "delivered", order_count: 7 }],
  payment_status: [{ payment_status: "awaiting_manual_payment", order_count: 2 }],
});
assert.match(ship.summary, /30% backlog/);
assert.match(ship.draft, /Daily Packing & Courier Handoff Checklist/);

// 5. returns-manager
const ret = run("returns-manager", {
  return_reason_aggregates: [{ status: "requested", reason: "Jar leaked in transit", request_count: 2 }],
});
assert.match(ret.summary, /2 urgent food-safety\/damage/);
assert.match(ret.analysis, /URGENT \(24h\)/);

// 6. supplier-manager
const sup = run("supplier-manager", {
  supplier_directory: [{ name: "Pilani Glass Co", category: "jars", is_active: true, gst_number: "" }],
});
assert.match(sup.summary, /1 missing GST; 1 single-source category risk/);

// 7. finance-analyst
const fin = run("finance-analyst", {
  monthly_order_totals: [{ month: "2026-12", order_total_inr: 12000, order_count: 4 }, { month: "2026-11", order_total_inr: 10000, order_count: 5 }],
  refund_totals: [{ refunded_inr: 1000 }],
  expense_totals: [{ expense_inr: 5000 }],
});
assert.match(fin.summary, /AOV ₹2,444/);
assert.match(fin.analysis, /\+20% vs prior month/);

// 8. marketing-manager
const mkt = run("marketing-manager", {
  weekly_order_aggregates: [{ week: "2026-W52", order_count: 12, order_total_inr: 24000 }, { week: "2026-W51", order_count: 10, order_total_inr: 20000 }],
  popular_order_items: [{ item_title: "A2 Bilona Ghee", quantity_ordered: 15 }],
});
assert.match(mkt.summary, /\+20% WoW orders/);
assert.match(mkt.draft, /3 Zero-API Campaign Briefs/);

// 9. social-media-manager
const soc = run("social-media-manager", {
  published_products: [{ name_en: "A2 Bilona Ghee", production_method: "Wooden Bilona" }],
  published_site_content: [{ title: "Story" }],
});
assert.match(soc.draft, /Day 1 \(Reel\)/);
assert.match(soc.draft, /Day 7 \(Shop Story\)/);

// 10. seo-manager
const seo = run("seo-manager", {
  public_catalogue: [{ slug: "a2-bilona-ghee", name_en: "A2 Bilona Ghee", description_en: "Short" }],
  published_content_titles: [{ content_key: "home", title: "Home" }],
});
assert.match(seo.draft, /Title \(/);
assert.match(seo.draft, /Meta  \(/);

// 11. sales-manager
const sales = run("sales-manager", {
  b2b_enquiry_aggregates: [{ status: "new", enquiry_count: 2, requested_quantity: 40 }],
  corporate_enquiry_aggregates: [{ status: "open", enquiry_count: 1 }],
});
assert.match(sales.summary, /1 bulk tier group/);

// 12. product-manager
const prod = run("product-manager", {
  catalogue: [{ slug: "a2-ghee", sku: "G1", price_inr: 0, stock_qty: 5, description_en: "", production_method: "", storage_instructions: "" }],
});
assert.match(prod.summary, /1 zero-price alert/);
assert.match(prod.analysis, /PRICE=0/);

// 13. customer-support (synonym/Hinglish matching!)
const supQ = run("customer-support", {
  customer_question: "bilona घी delivery kab hogi?",
  published_knowledge: [
    { category: "ghee", title: "A2 Bilona Ghee Dispatch", question_patterns: "ghee shipping|delivery time", answer: "Dispatched from Pilani within 24–48 hours." },
  ],
  published_products: [],
});
assert.match(supQ.summary, /confidence: HIGH|confidence: MEDIUM/);
assert.match(supQ.draft, /Pilani within 24–48 hours/);

// 14. customer-follow-up
const fu = run("customer-follow-up", {
  contact_consent_aggregates: [{ whatsapp_opt_in: true, customer_count: 8 }, { whatsapp_opt_in: false, customer_count: 2 }],
  waitlist_status_aggregates: [{ status: "pending", entry_count: 3 }],
});
assert.match(fu.summary, /80%/);
assert.match(fu.draft, /Day 28/);

// 15. quality-compliance
const qc = run("quality-compliance", {
  batch_records: [
    { batch_code: "B1", product_slug: "a2-ghee", is_approved: true, lab_report_url: "https://example.com/lab.pdf", best_before_date: "2027-06-01" },
    { batch_code: "B2", product_slug: "a2-ghee", is_approved: false, lab_report_url: "", best_before_date: "2026-12-01" },
    { batch_code: "B3", product_slug: "dhoop", is_approved: true, lab_report_url: "https://example.com/d.pdf", best_before_date: "2027-01-10" },
  ],
});
assert.match(qc.summary, /1 expired; 1 expiring <=30d; 1 unapproved; 1 missing lab report/);
assert.match(qc.analysis, /\[RELEASE_READY\] B1/);

// 16. website-operations
const web = run("website-operations", {
  published_content_health: [
    { content_key: "faq", title: "FAQ", updated_at: "2026-05-01T00:00:00Z" },
    { content_key: "story", title: "Story", updated_at: "2026-09-01T00:00:00Z" },
  ],
  catalogue_health: [{ active_products: 5, total_products: 6 }],
});
assert.match(web.summary, /1 >=180d urgent, 1 90–179d review/);

// 17. herd-erp-manager
const herd = run("herd-erp-manager", {
  herd_cattle_summary: [{ status: "milking", cattle_count: 8, with_health_notes: 1 }],
  milk_yield_windows: [
    { window_key: "last_7d", total_litres: 120, avg_fat_percent: 4.9, log_count: 14 },
    { window_key: "prev_7d", total_litres: 100, avg_fat_percent: 4.8, log_count: 14 },
  ],
  bilona_batch_records: [{ batch_code: "BB-1", milk_litres: 90, ghee_litres: 3, jar_count: 6, milk_cost_inr: 6000, packaging_cost_inr: 600, labour_fuel_cost_inr: 900, shipping_avg_inr: 100, selling_price_per_jar_inr: 1999 }],
});
assert.match(herd.summary, /8 cattle.*120\.0L.*\+20%/);

// 18. blog-editorial-manager
const blog = run("blog-editorial-manager", {
  blog_editorial_rows: [{ slug: "a2-ghee", status: "published", seo_title: "", seo_description: "", faq_count: 0, source_count: 0, content_len: 1200, updated_at: "2026-12-20T00:00:00Z" }],
  editorial_tool_runs: [{ tool_name: "write_blog", status: "completed", run_count: 2 }],
});
assert.match(blog.summary, /1 published.*1 missing SEO meta/);

// 19. community-moderator
const comm = run("community-moderator", {
  community_post_aggregates: [{ status: "pending", post_count: 2, total_likes: 0, total_comments: 0 }],
  community_comment_aggregates: [{ status: "pending", comment_count: 1 }],
  community_report_aggregates: [{ reason: "spam", report_count: 1 }],
  review_aggregates: [{ product_slug: "a2-bilona-ghee", is_approved: false, review_count: 1, avg_rating: 5 }],
});
assert.match(comm.summary, /2 pending post\(s\), 1 pending comment\(s\), 1 report\(s\), 1 unapproved review\(s\)/);

// 20. stays-hospitality-manager
const stays = run("stays-hospitality-manager", {
  stay_bookings: [{ stay_slug: "bhunga-1", status: "pending", check_in: "2026-12-28T00:00:00Z", guests_count: 2, nights_count: 2, total_amount_inr: 8000, expires_at: "2026-12-26T00:00:00Z" }],
  bhunga_stay_aggregates: [],
});
assert.match(stays.summary, /1 pending.*1 expiring <=24h.*1 arrival\(s\) in next 14d/);

// 21. gau-seva-steward
const seva = run("gau-seva-steward", {
  cow_profile_summary: [{ is_sponsorable: true, cow_count: 4 }],
  sponsorship_aggregates: [{ plan_type: "monthly", status: "active", calf_label: "general", seva_count: 2, total_inr: 4200 }],
});
assert.match(seva.summary, /4\/4 sponsorable.*2 active\/paid/);

// 22. loyalty-growth-manager
const loy = run("loyalty-growth-manager", {
  coupon_rows: [{ code: "FEST10", is_active: true, reward_type: "percent", max_uses: 10, uses_count: 9, expires_at: "2026-12-29T00:00:00Z" }],
  redemption_totals: [{ total_redemptions: 9 }],
  referral_aggregates: [{ status: "credited", referral_count: 3, points_sum: 300 }],
  loyalty_ledger_aggregates: [{ transaction_type: "earn", tx_count: 5, total_points: 500 }],
});
assert.match(loy.summary, /1 expiring <=7d, 1 >=80% cap/);

// 23. knowledge-librarian
const kn = run("knowledge-librarian", {
  knowledge_doc_aggregates: [{ folder: "ops", status: "published", sync_to_ai: false, doc_count: 2 }],
  knowledge_workflow_aggregates: [{ category: "admin", enabled: true, wf_count: 5 }],
  memory_aggregates: [{ domain: "agent_lesson", status: "active", mem_count: 4 }],
  skill_aggregates: [{ agent_key: "seo-manager", status: "active", skill_count: 3 }],
  qa_cache_aggregates: [{ active_entries: 10, total_hits: 42, positive_fb: 5, negative_fb: 1 }],
});
assert.match(kn.summary, /2 doc\(s\) \(2 not AI-synced\).*42 QA cache hit/);

// 24. security-audit-monitor
const sec = run("security-audit-monitor", {
  outbox_aggregates: [{ channel: "email", status: "failed", msg_count: 2 }],
  central_event_aggregates: [{ severity: "warning", unacked: true, evt_count: 3 }],
  automation_run_aggregates: [{ status: "completed", run_count: 6 }, { status: "failed", run_count: 1 }],
  upgrade_proposal_aggregates: [{ status: "pending", prop_count: 2 }],
  audit_action_aggregates: [{ action: "AGENT_RUN", action_count: 4 }],
});
assert.match(sec.summary, /2 failed outbox.*3 unacked warning\/error/);

// Unknown fallback
const unknown = run("nonexistent-agent", {});
assert.match(unknown.summary, /No deterministic workflow registered/);

console.log("All 24 zero-API deterministic agents passed comprehensive unit tests (0 external API calls).");
