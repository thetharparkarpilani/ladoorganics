/**
 * Deterministic zero-API central orchestration, customer care, retention,
 * batch quality/compliance, and website operations agents.
 */
import {
  ageDays,
  clampScore,
  daysUntil,
  expandWithSynonyms,
  makeResult,
  num,
  pct,
  rows,
  str,
  timestamp,
  tokenizeText,
  type AgentSubtaskProposal,
  type AgentTaskInput,
  type AgentTaskResult,
} from "./shared.ts";

export function runCareOpsAgent(input: AgentTaskInput, now: number): AgentTaskResult | null {
  const d = input.context;

  switch (input.agentKey) {
    case "central-manager": {
      const agents = rows(d, "agent_status");
      const tasks = rows(d, "task_status");
      const orders = rows(d, "order_status");
      const inventory = rows(d, "inventory_summary")[0] || {};
      const returns = rows(d, "returns_status");
      const batches = rows(d, "batch_status")[0] || {};

      const disabled = agents.filter((x) => x.enabled !== true);
      const notReady = agents.filter((x) => x.runtime_ready !== true);
      const failedTasks = tasks
        .filter((x) => str(x, "status") === "failed")
        .reduce((sum, x) => sum + num(x.count), 0);
      const openTasks = tasks
        .filter((x) => ["queued", "running", "needs_approval", "failed"].includes(str(x, "status")))
        .reduce((sum, x) => sum + num(x.count), 0);

      const pendingOrders = orders
        .filter((x) => str(x, "status") === "pending_confirmation")
        .reduce((sum, x) => sum + num(x.count), 0);
      const outOfStock = num(inventory.out_of_stock);
      const lowStock = num(inventory.low_stock);
      const openReturns = returns
        .filter((x) => !["resolved", "rejected", "closed", "refunded"].includes(str(x, "status")))
        .reduce((sum, x) => sum + num(x.count), 0);
      const unapprovedBatches = num(batches.unapproved_batches);

      const healthScore = clampScore(
        100 -
          outOfStock * 12 -
          lowStock * 4 -
          pendingOrders * 3 -
          openReturns * 6 -
          unapprovedBatches * 8 -
          failedTasks * 10
      );

      const proposals: AgentSubtaskProposal[] = [];
      if (pendingOrders > 0) {
        proposals.push({
          agent_key: "order-manager",
          title: "Review pending confirmation orders",
          instruction:
            "Review pending confirmation order exceptions using the recent read-only order snapshot. Identify stale orders and list evidence required; do not contact customers or change order status.",
        });
      }
      if (outOfStock > 0 || lowStock > 0) {
        proposals.push({
          agent_key: "inventory-manager",
          title: "Review low and out-of-stock variants",
          instruction:
            "Identify active variants with zero or low stock. Report SKU, current quantity and owner-reviewed replenishment priorities. Do not change stock.",
        });
      }
      if (openReturns > 0) {
        proposals.push({
          agent_key: "returns-manager",
          title: "Review unresolved return requests",
          instruction:
            "Summarise unresolved return status and reason groups. Identify policy evidence required; do not approve returns, refund or restock.",
        });
      }
      if (unapprovedBatches > 0) {
        proposals.push({
          agent_key: "quality-compliance",
          title: "Review unapproved product batches",
          instruction:
            "Check batch documentation and list unapproved batches requiring quality review. Do not approve or release any batch.",
        });
      }

      const priorityLines = [
        ...(outOfStock > 0 ? [`[P0] ${outOfStock} variant(s) out of stock`] : []),
        ...(unapprovedBatches > 0 ? [`[P0] ${unapprovedBatches} unapproved batch(es) awaiting review`] : []),
        ...(failedTasks > 0 ? [`[P1] ${failedTasks} failed agent task(s) need attention`] : []),
        ...(openReturns > 0 ? [`[P1] ${openReturns} unresolved return request(s)`] : []),
        ...(pendingOrders > 0 ? [`[P1] ${pendingOrders} pending confirmation order(s)`] : []),
        ...(lowStock > 0 ? [`[P2] ${lowStock} low-stock variant(s) (1–5 units)`] : []),
      ];

      return makeResult(
        `Central health ${healthScore}/100: ${agents.length} registered agents; ${disabled.length} disabled; ${notReady.length} not ready; ${openTasks} open/failed tasks; ${proposals.length} specialist proposal(s).`,
        [
          `Executive Health Score: ${healthScore}/100`,
          ...(priorityLines.length ? ["Priority Queue:", ...priorityLines] : ["No operational bottlenecks detected."]),
          "",
          "Agent readiness:",
          ...agents.map(
            (x) =>
              `- ${str(x, "agent_key")}: enabled=${String(x.enabled)}, ready=${String(x.runtime_ready)}`
          ),
          "Task pipeline:",
          ...tasks.map((x) => `- ${str(x, "status")}: ${num(x.count)}`),
          "Order pipeline:",
          ...orders.map((x) => `- ${str(x, "status")}: ${num(x.count)}`),
          "Inventory:",
          `- out of stock: ${outOfStock}`,
          `- low stock: ${lowStock}`,
          "Returns:",
          ...returns.map((x) => `- ${str(x, "status")}: ${num(x.count)}`),
          `Unapproved batches: ${unapprovedBatches}`,
        ].join("\n"),
        "Read-only executive orchestration report. Any specialist proposals remain blocked until separately approved by the owner.",
        [
          ...(disabled.length ? [`Owner review required for ${disabled.length} disabled agents.`] : []),
          ...(notReady.length ? [`Runtime readiness missing for ${notReady.length} agents.`] : []),
          ...(proposals.length
            ? [`Central Manager identified ${proposals.length} specialist follow-up task(s).`]
            : []),
          ...(openTasks ? ["Review the open/failed task queue and approvals."] : []),
        ],
        agents.length ? [] : ["Agent registry snapshot was empty."],
        proposals
      );
    }

    case "customer-support": {
      const knowledge = rows(d, "published_knowledge");
      const products = rows(d, "published_products");
      const queryRaw = String(d.customer_question ?? input.instruction);
      const queryLower = queryRaw.toLowerCase();
      const queryExpanded = expandWithSynonyms(tokenizeText(queryRaw));

      const scored = knowledge
        .map((entry) => {
          let score = 0;
          const patterns = str(entry, "question_patterns")
            .split("|")
            .map((p) => p.trim().toLowerCase())
            .filter((p) => p.length > 2);

          for (const pattern of patterns) {
            if (queryLower.includes(pattern)) {
              score += 10;
              continue;
            }
            const terms = pattern.split(/\s+/).filter((t) => t.length > 2);
            if (terms.length >= 2 && terms.every((t) => queryLower.includes(t))) {
              score += 6;
            }
          }

          const entryTokens = new Set(
            tokenizeText(`${str(entry, "title")} ${str(entry, "category")} ${patterns.join(" ")}`)
          );
          let overlap = 0;
          for (const token of queryExpanded) {
            if (entryTokens.has(token)) overlap++;
          }
          score += overlap * 2;
          return { entry, score };
        })
        .filter((item) => item.score >= 4)
        .sort((a, b) => b.score - a.score)
        .slice(0, 3);

      const confidence =
        !scored.length ? "NONE" : scored[0].score >= 10 ? "HIGH" : scored[0].score >= 6 ? "MEDIUM" : "LOW";
      const answer = scored
        .map(({ entry }) => `${str(entry, "title")}: ${str(entry, "answer")}`)
        .join("\n\n");

      return makeResult(
        scored.length
          ? `Found ${scored.length} local knowledge match(es) (confidence: ${confidence}, zero AI API).`
          : `Loaded ${knowledge.length} approved knowledge entries and ${products.length} products; no confident local match.`,
        scored.length
          ? scored
              .map(
                ({ entry, score }) =>
                  `- [score=${score}] ${str(entry, "category")} / ${str(entry, "title")}`
              )
              .join("\n")
          : "No published question pattern or synonym group met the confidence threshold.",
        answer ||
          "No customer-facing answer was auto-generated. Hand off to the owner/support desk so no unverified policy fact is stated.",
        scored.length
          ? [
              `Match confidence is ${confidence}. Verify that the approved reply fits the customer's exact order/request before sending.`,
            ]
          : ["Do not invent policy or product facts; add this question pattern to the approved knowledge base."],
        scored.length ? [] : ["No confident published knowledge match found."]
      );
    }

    case "customer-follow-up": {
      const consent = rows(d, "contact_consent_aggregates");
      const wait = rows(d, "waitlist_status_aggregates");
      const yes = consent
        .filter((x) => x.whatsapp_opt_in === true)
        .reduce((a, x) => a + num(x.customer_count), 0);
      const other = consent
        .filter((x) => x.whatsapp_opt_in !== true)
        .reduce((a, x) => a + num(x.customer_count), 0);
      const totalProfiles = yes + other;
      const optInPct = pct(yes, totalProfiles);
      const waitTotal = wait.reduce((a, x) => a + num(x.entry_count), 0);

      return makeResult(
        `Consent summary: ${yes}/${totalProfiles} opted in (${optInPct}%); ${other} excluded/unknown; ${waitTotal} waitlist entries.`,
        [
          "Consent breakdown:",
          ...consent.map(
            (x) => `- opted_in=${String(x.whatsapp_opt_in)}: ${num(x.customer_count)}`
          ),
          "Waitlist:",
          ...wait.map((x) => `- ${str(x, "status")}: ${num(x.entry_count)}`),
        ].join("\n"),
        [
          "Consent-Safe Post-Delivery Cadence (draft only — no message sent):",
          "- Day 3 post-delivery: \"Namaste! Did your Lado Organics parcel arrive safely with intact seal?\"",
          "- Day 10 post-delivery: Invite honest feedback/Google review (never incentivized).",
          "- Day 28 (A2 Ghee households, opt-in only): Gentle refill reminder + Essentials Club link.",
        ].join("\n"),
        [
          "Only message verified, purpose-specific opt-in contacts.",
          "Strictly exclude opted-out and unknown-consent profiles from WhatsApp outreach.",
        ],
        consent.length || wait.length ? [] : ["No consent or waitlist aggregates returned."]
      );
    }

    case "quality-compliance": {
      const batches = rows(d, "batch_records");
      const unapproved = batches.filter((x) => x.is_approved !== true);
      const missingLab = batches.filter((x) => !str(x, "lab_report_url"));
      const expired = batches.filter(
        (x) => timestamp(x.best_before_date) > 0 && timestamp(x.best_before_date) < now
      );
      const expiringSoon = batches.filter((x) => {
        const left = daysUntil(x.best_before_date, now);
        return left !== null && left >= 0 && left <= 30;
      });
      const compliant = batches.filter(
        (x) =>
          x.is_approved === true &&
          Boolean(str(x, "lab_report_url")) &&
          (daysUntil(x.best_before_date, now) ?? 999) >= 0
      );
      const complianceScore = pct(compliant.length, batches.length);

      return makeResult(
        `Batch compliance ${complianceScore}% (${compliant.length}/${batches.length} release-ready); ${expired.length} expired; ${expiringSoon.length} expiring <=30d; ${unapproved.length} unapproved; ${missingLab.length} missing lab report.`,
        batches
          .map((x) => {
            const left = daysUntil(x.best_before_date, now);
            const tag =
              left !== null && left < 0
                ? "EXPIRED"
                : left !== null && left <= 30
                  ? `EXPIRING_${left}d`
                  : x.is_approved !== true
                    ? "UNAPPROVED"
                    : !str(x, "lab_report_url")
                      ? "NO_LAB_LINK"
                      : "RELEASE_READY";
            return `- [${tag}] ${str(x, "batch_code")} / ${str(x, "product_slug")}: best-before=${str(x, "best_before_date") || "missing"}`;
          })
          .join("\n") || "No batch rows.",
        "Batch documentation checklist only. No batch was approved, released or altered.",
        [
          ...(expired.length
            ? [`URGENT: Quarantine and investigate ${expired.length} expired batch(es) immediately.`]
            : []),
          ...(expiringSoon.length
            ? [`Plan clearance/stock rotation for ${expiringSoon.length} batch(es) expiring within 30 days.`]
            : []),
          ...(missingLab.length
            ? [`Attach verified lab-report links for ${missingLab.length} batch(es).`]
            : []),
          "Verify laboratory reports and regulatory requirements with the responsible compliance professional.",
        ],
        batches.length ? [] : ["No batch records returned."]
      );
    }

    case "website-operations": {
      const content = rows(d, "published_content_health");
      const catalogue = rows(d, "catalogue_health")[0] || {};
      const stale90 = content.filter((x) => {
        const a = ageDays(x.updated_at, now);
        return a >= 90 && a < 180;
      });
      const stale180 = content.filter((x) => ageDays(x.updated_at, now) >= 180);
      const staleTotal = stale90.length + stale180.length;

      return makeResult(
        `Website health: ${content.length} content records (${stale180.length} >=180d urgent, ${stale90.length} 90–179d review); ${num(catalogue.active_products)}/${num(catalogue.total_products)} products active.`,
        staleTotal
          ? [
              ...stale180.map(
                (x) => `- [URGENT 180d+] ${str(x, "content_key")}: ${str(x, "title")} (${ageDays(x.updated_at, now)}d)`
              ),
              ...stale90.map(
                (x) => `- [REVIEW 90d+] ${str(x, "content_key")}: ${str(x, "title")} (${ageDays(x.updated_at, now)}d)`
              ),
            ].join("\n")
          : "No content older than 90 days.",
        [
          "Owner Release & QA Checklist (read-only — no source or DNS modified):",
          "[ ] Verify GitHub Actions CI green & Vercel Production READY.",
          "[ ] Check 0 new runtime errors & /admin/system health checks.",
          "[ ] Smoke-test homepage, /store, checkout, and /admin on mobile.",
        ].join("\n"),
        [
          ...(stale180.length
            ? [`Refresh ${stale180.length} content record(s) untouched for 180+ days.`]
            : []),
          "Review stale pages for factual accuracy and broken links.",
          "Run tests and obtain owner approval before production release.",
        ],
        content.length ? [] : ["No site-content records returned."]
      );
    }

    default:
      return null;
  }
}
