/**
 * Deterministic zero-API central orchestration, customer care, retention,
 * batch quality/compliance, and website operations agents.
 */
import {
  ageDays,
  clampScore,
  daysUntil,
  expandWithSynonyms,
  inr,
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
      const support = rows(d, "support_open")[0] || {};
      const bookings = rows(d, "bookings_pending")[0] || {};
      const community = rows(d, "community_health")[0] || {};
      const contentPipe = rows(d, "content_pipeline")[0] || {};
      const erp = rows(d, "erp_snapshot")[0] || {};
      const isContentRequest =
        !/^(Daily |On-demand sweep:)/i.test(input.title) &&
        !/\b(audit|check|count|counts|status|report|moderation|health|review)\b/i.test(
          `${input.title} ${input.instruction}`
        ) &&
        (
          /\b(write|create|generate|draft|compose|make)\b.{0,40}\b(blog|article|community post|social post|instagram|reel|caption)\b/i.test(
            `${input.title} ${input.instruction}`
          ) ||
          /^(blog|community post|social post)\b/i.test(input.title.trim())
        );

      const disabled = agents.filter((x) => x.enabled !== true);
      const notReady = agents.filter((x) => x.runtime_ready !== true);
      const failedTasks = tasks
        .filter((x) => str(x, "status") === "failed")
        .reduce((sum, x) => sum + num(x.count), 0);

      const pendingOrders = orders
        .filter((x) => str(x, "status") === "pending_confirmation")
        .reduce((sum, x) => sum + num(x.count), 0);
      const pendingOrderValue = orders
        .filter((x) => str(x, "status") === "pending_confirmation")
        .reduce((sum, x) => sum + num(x.total_inr), 0);
      const outOfStock = num(inventory.out_of_stock);
      const lowStock = num(inventory.low_stock);
      const openReturns = returns
        .filter((x) => !["resolved", "rejected", "closed", "refunded"].includes(str(x, "status")))
        .reduce((sum, x) => sum + num(x.count), 0);
      const unapprovedBatches = num(batches.unapproved_batches);
      const openTickets = num(support.open_tickets);
      const pendingBookings = num(bookings.pending_bookings);
      const pendingCommunity = num(community.pending_posts);
      const totalReports = num(community.total_reports);
      const blogDrafts = num(contentPipe.blog_drafts);
      const blogPublished = num(contentPipe.blog_published);
      const socialDrafts = num(contentPipe.social_drafts);
      const activeSkills = num(contentPipe.active_skills);

      const healthScore = clampScore(
        100 -
          outOfStock * 12 -
          lowStock * 4 -
          Math.min(15, pendingOrders * 3) -
          openReturns * 6 -
          unapprovedBatches * 8 -
          Math.min(20, failedTasks * 3)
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
        ...(outOfStock > 0 ? [`[P0] ${outOfStock} variant(s) out of stock — schedule churning`] : []),
        ...(unapprovedBatches > 0 ? [`[P0] ${unapprovedBatches} unapproved batch(es) awaiting review (/admin/erp)`] : []),
        ...(pendingOrders > 0 ? [`[P1] ${pendingOrders} pending order(s) worth ${inr(pendingOrderValue)} (/admin/orders)`] : []),
        ...(openReturns > 0 ? [`[P1] ${openReturns} unresolved return request(s) (/admin/orders)`] : []),
        ...(openTickets > 0 ? [`[P1] ${openTickets} open support ticket(s) (/admin/support)`] : []),
        ...(pendingBookings > 0 ? [`[P1] ${pendingBookings} pending Bhunga stay enquiry(ies) (/admin/bookings)`] : []),
        ...(pendingCommunity > 0 ? [`[P2] ${pendingCommunity} community post(s) awaiting moderation (/admin/community)`] : []),
        ...(blogDrafts > 0 || socialDrafts > 0 ? [`[P2] Content awaiting your Publish click: ${blogDrafts} blog draft(s), ${socialDrafts} social draft(s)`] : []),
        ...(failedTasks > 0 ? [`[P2] ${failedTasks} historical failed task(s) in queue`] : []),
        ...(lowStock > 0 ? [`[P2] ${lowStock} low-stock variant(s) (1–5 units)`] : []),
      ];

      if (isContentRequest) {
        return makeResult(
          `Content requests run in Lado AI (/admin/ultimate-ai) — not this zero-token ops agent. Live right now: ${blogPublished} published blog(s), ${blogDrafts} blog draft(s), ${socialDrafts} social draft(s).`,
          [
            `You asked: "${input.title}"`,
            "Deterministic ops agents never call Gemini or write original articles.",
            `Current content pipeline: ${blogPublished} published, ${blogDrafts} draft blog(s), ${socialDrafts} social draft(s), ${activeSkills} active AI skill(s).`,
          ].join("\n"),
          "Open Lado AI (/admin/ultimate-ai) to write, read, edit & publish SEO blogs, community posts, or social campaigns — or click 'Run daily skills & SEO drafts' above.",
          [
            "Use /admin/ultimate-ai for any original blog, community, or social writing task.",
            ...(blogDrafts > 0 ? [`Review ${blogDrafts} ready blog draft(s) in /admin/blogs.`] : []),
            ...(socialDrafts > 0 ? [`Review ${socialDrafts} ready social draft(s) in /admin/blogs or /admin/ultimate-ai.`] : []),
          ],
          [],
          []
        );
      }

      return makeResult(
        `Business pulse ${healthScore}/100: ${pendingOrders} pending order(s) (${inr(pendingOrderValue)}), ${outOfStock} out-of-stock, ${openTickets} open ticket(s), ${blogPublished} published blog(s), ${socialDrafts} social draft(s), ${activeSkills} AI skill(s).`,
        [
          `Executive Health Score: ${healthScore}/100 (${agents.length} agents: ${agents.length - disabled.length} enabled, ${agents.length - notReady.length} ready)`,
          ...(priorityLines.length ? ["Priority Action Queue:", ...priorityLines] : ["All queues look clean — zero bottlenecks detected."]),
          "",
          `Orders: ${orders.map((x) => `${str(x, "status")}=${num(x.count)} (${inr(num(x.total_inr))})`).join(", ") || "none"}`,
          `Content & AI: blogs_published=${blogPublished}, blog_drafts=${blogDrafts}, social_drafts=${socialDrafts}, active_skills=${activeSkills}`,
          `Farm ERP: cattle=${num(erp.cattle_count)}, milk_7d=${num(erp.milk_7d_litres)}L, bilona_batches=${num(erp.bilona_batches)}`,
          `Inventory: out_of_stock=${outOfStock}, low_stock=${lowStock} | Unapproved batches: ${unapprovedBatches}`,
          `Support: ${openTickets} open | Bookings pending: ${pendingBookings} | Community pending: ${pendingCommunity} (${totalReports} report(s))`,
          `Task pipeline: ${tasks.map((x) => `${str(x, "status")}=${num(x.count)}`).join(", ") || "none"}`,
        ].join("\n"),
        priorityLines.length
          ? `Today's Top Founder Priorities (read-only briefing):\n${priorityLines.join("\n")}`
          : "All store, support, batch, and agent queues are clear.",
        [
          ...(pendingOrders > 0 ? [`Confirm ${pendingOrders} pending order(s) worth ${inr(pendingOrderValue)} in /admin/orders.`] : []),
          ...(blogDrafts > 0 || socialDrafts > 0 ? [`Review ${blogDrafts} blog draft(s) and ${socialDrafts} social draft(s).`] : []),
          ...(disabled.length ? [`Owner review required for ${disabled.length} disabled agents.`] : []),
          ...(notReady.length ? [`Runtime readiness missing for ${notReady.length} agents.`] : []),
          ...(proposals.length ? [`Central Manager flagged ${proposals.length} specialist follow-up check(s).`] : []),
        ],
        agents.length ? [] : ["Agent registry snapshot was empty."],
        proposals
      );
    }

    case "customer-support": {
      const knowledge = rows(d, "published_knowledge");
      const products = rows(d, "published_products");
      const tickets = rows(d, "open_ticket_summary");
      const isCoverageAudit =
        !d.customer_question &&
        !/\?/.test(input.title) &&
        (
          /^On-demand sweep:/i.test(input.title) ||
          /\b(coverage audit|knowledge audit|faq audit|ticket summary|open ticket)\b/i.test(
            `${input.title} ${input.instruction}`
          )
        );

      if (isCoverageAudit) {
        const categories = new Map<string, number>();
        for (const entry of knowledge) {
          const cat = str(entry, "category") || "general";
          categories.set(cat, (categories.get(cat) || 0) + 1);
        }
        const openTickets = tickets
          .filter((t) => ["open", "in_progress", "waiting_customer"].includes(str(t, "status")))
          .reduce((sum, t) => sum + num(t.ticket_count), 0);
        const missingStorage = products.filter((p) => !str(p, "storage_instructions"));
        const genericBrandWords = new Set(["pure", "lado", "farm", "organics", "organic", "natural", "india", "pilani"]);
        const uncoveredProducts = products.filter((p) => {
          const nameTokens = tokenizeText(str(p, "name_en")).filter(
            (t) => t.length >= 4 && !genericBrandWords.has(t)
          );
          if (!nameTokens.length) return false;
          return !knowledge.some((k) => {
            const hay = `${str(k, "title")} ${str(k, "question_patterns")} ${str(k, "answer")}`.toLowerCase();
            return nameTokens.some((tok) => new RegExp(`\\b${tok.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`, "i").test(hay));
          });
        });

        return makeResult(
          `Support audit: ${openTickets} open ticket(s), ${knowledge.length} published FAQ(s) across ${categories.size} category(ies), ${uncoveredProducts.length} product(s) without direct FAQ coverage.`,
          [
            `Open tickets: ${openTickets}`,
            ...(tickets.length
              ? tickets.map((t) => `- ticket ${str(t, "status")}: ${num(t.ticket_count)}`)
              : ["- No tickets recorded yet."]),
            "",
            `Published FAQs by category (${knowledge.length} total):`,
            ...([...categories.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([c, n]) => `- ${c}: ${n}`)),
            "",
            `Products missing storage instructions: ${missingStorage.length}`,
            ...(missingStorage.map((p) => `- ${str(p, "name_en")} (${str(p, "slug")})`)),
            `Products with no matching FAQ pattern: ${uncoveredProducts.length}`,
            ...(uncoveredProducts.map((p) => `- ${str(p, "name_en")}`)),
          ].join("\n"),
          "Read-only support & FAQ coverage audit. Zero customer messages sent and zero FAQ entries altered.",
          [
            ...(openTickets > 0 ? [`Answer ${openTickets} open ticket(s) inside /admin/support.`] : ["Zero open support tickets right now."]),
            ...(uncoveredProducts.length
              ? [`Add FAQ entries for: ${uncoveredProducts.map((p) => str(p, "name_en")).join(", ")}.`]
              : []),
            ...(missingStorage.length
              ? [`Add storage instructions for ${missingStorage.length} active product(s) in /admin/inventory.`]
              : []),
          ],
          knowledge.length ? [] : ["No published ai_knowledge entries returned."]
        );
      }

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
