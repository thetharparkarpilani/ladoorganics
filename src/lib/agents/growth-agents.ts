/**
 * Deterministic zero-API growth, social calendar, SEO, sales & catalogue agents.
 * Strictly fact-grounded: zero invented health claims, zero external AI calls.
 */
import {
  clampScore,
  formatGroupedCounts,
  inr,
  makeResult,
  num,
  pct,
  rows,
  str,
  type AgentTaskInput,
  type AgentTaskResult,
} from "./shared.ts";

function buildMetaDraft(name: string, method: string): { title: string; description: string } {
  const cleanName = name || "Lado Organics Farm Product";
  const methodNote = method ? ` Made via ${method}.` : " Small-batch from Pilani, Rajasthan.";
  const title = `${cleanName} | Lado Organics Pilani`.slice(0, 62);
  const description = `Shop ${cleanName} direct from Lado Organics in Pilani, Rajasthan.${methodNote} Batch-traceable, COD & UPI available.`.slice(0, 158);
  return { title, description };
}

export function runGrowthAgent(input: AgentTaskInput): AgentTaskResult | null {
  const d = input.context;

  switch (input.agentKey) {
    case "marketing-manager": {
      const weeks = rows(d, "weekly_order_aggregates");
      const popular = rows(d, "popular_order_items");
      const latestOrders = weeks[0] ? num(weeks[0].order_count) : 0;
      const latestRev = weeks[0] ? num(weeks[0].order_total_inr) : 0;
      const prevOrders = weeks[1] ? num(weeks[1].order_count) : 0;
      const prevRev = weeks[1] ? num(weeks[1].order_total_inr) : 0;

      const orderDelta =
        prevOrders > 0 ? Math.round(((latestOrders - prevOrders) / prevOrders) * 100) : null;
      const revDelta =
        prevRev > 0 ? Math.round(((latestRev - prevRev) / prevRev) * 100) : null;
      const topItem = popular[0] ? str(popular[0], "item_title") : "A2 Bilona Ghee";

      return makeResult(
        `Marketing brief: ${latestOrders} orders (${inr(latestRev)}) in latest week${orderDelta !== null ? ` (${orderDelta >= 0 ? "+" : ""}${orderDelta}% WoW orders)` : ""}; top SKU: ${topItem}.`,
        [
          ...(revDelta !== null ? [`WoW Revenue Delta: ${revDelta >= 0 ? "+" : ""}${revDelta}%`] : []),
          "Weekly orders:",
          ...weeks.map(
            (x) => `- ${str(x, "week")}: ${num(x.order_count)} orders, ${inr(num(x.order_total_inr))}`
          ),
          "",
          "Popular products:",
          ...popular.map((x) => `- ${str(x, "item_title")}: ${num(x.quantity_ordered)} units`),
        ].join("\n"),
        [
          "3 Zero-API Campaign Briefs (owner approval required before publishing/spend):",
          `1. Hero Spotlight (${topItem}): Highlight batch traceability + Pilani wooden Bilona heritage in Reels & WhatsApp status.`,
          "2. Cross-Sell Bundle: Pair kitchen staple (A2 Bilona Ghee) with non-food home care (Tharparkar Dhoop) for festive gifting.",
          "3. Repeat Refill Nudge: Send consented households a reminder around day 28–30 with Essentials Club subscription link.",
        ].join("\n"),
        [
          "Compare order trends and product demand before committing ad budget.",
          "Use only approved product facts; do not invent health or certification claims.",
        ],
        weeks.length ? [] : ["No weekly order aggregates returned."]
      );
    }

    case "social-media-manager": {
      const products = rows(d, "published_products");
      const content = rows(d, "published_site_content");
      const heroProduct = products[0] ? str(products[0], "name_en") : "A2 Bilona Ghee";
      const dhoopProduct =
        products.find((p) => /dhoop|dhup/i.test(str(p, "name_en"))) || products[1];
      const dhoopName = dhoopProduct ? str(dhoopProduct, "name_en") : "Tharparkar Dhoop";
      const soilProduct =
        products.find((p) => /khad|vermi|compost/i.test(str(p, "name_en"))) || products[2];
      const soilName = soilProduct ? str(soilProduct, "name_en") : "Pure Kechua Khad";

      const calendar = [
        `Day 1 (Reel): Morning Bilona churn in Pilani — show wooden bilona texture & spotlight ${heroProduct}.`,
        `Day 2 (Carousel): "How to verify your batch" — walk through /trace batch lookup in 3 quick slides.`,
        `Day 3 (Photo/Story): Calm evening aarti setup featuring zero-charcoal ${dhoopName} (non-food sacred use).`,
        "Day 4 (Poll): \"Morning roti, warm khichdi, or festive halwa — how do you enjoy Bilona ghee?\"",
        `Day 5 (Tip Card): Balcony tulsi & kitchen garden soil care using ${soilName} (non-food soil input).`,
        "Day 6 (Farm Diary): Tharparkar herd pasture morning at Pilani + Bhunga stay invitation (/experiences).",
        `Day 7 (Shop Story): Weekend restock reminder for ${heroProduct} & ${dhoopName} — COD & UPI available at ladoorganics.in.`,
      ];

      return makeResult(
        `Built 7-day fact-grounded social calendar from ${products.length} published products and ${content.length} site content records.`,
        products
          .map(
            (x) =>
              `- ${str(x, "name_en")}: ${str(x, "production_method") || "production method not recorded"}`
          )
          .join("\n") || "No approved product facts available.",
        [
          "7-Day Draft Social Calendar (template-based, owner review required before posting):",
          ...calendar,
          "",
          "Hashtags: #LadoOrganics #Pilani #TharparkarCow #BilonaGhee #FarmToHome #BatchTraceable",
        ].join("\n"),
        [
          "Swap in real Pilani farm photos/clips before scheduling.",
          "Require owner approval before publishing; avoid unverified medical or certification claims.",
        ],
        products.length ? [] : ["No published product facts available."]
      );
    }

    case "seo-manager": {
      const products = rows(d, "public_catalogue");
      const content = rows(d, "published_content_titles");
      const shortDesc = products.filter((x) => str(x, "description_en").length < 80);

      const seenDesc = new Map<string, number>();
      for (const p of products) {
        const desc = str(p, "description_en").toLowerCase();
        if (desc.length >= 20) seenDesc.set(desc, (seenDesc.get(desc) || 0) + 1);
      }
      const duplicateCount = [...seenDesc.values()].filter((cnt) => cnt > 1).length;
      const seoScore = clampScore(100 - shortDesc.length * 14 - duplicateCount * 12);

      const metaDrafts = shortDesc.slice(0, 6).map((x) => {
        const draft = buildMetaDraft(str(x, "name_en") || str(x, "slug"), str(x, "production_method"));
        return [
          `• /store/${str(x, "slug")}`,
          `  Title (${draft.title.length}c): ${draft.title}`,
          `  Meta  (${draft.description.length}c): ${draft.description}`,
        ].join("\n");
      });

      return makeResult(
        `SEO Audit Score: ${seoScore}/100 across ${products.length} product pages & ${content.length} titles; ${shortDesc.length} short descriptions; ${duplicateCount} duplicate description group(s).`,
        [
          `Short descriptions (<80 chars): ${shortDesc.length}`,
          ...shortDesc.map(
            (x) => `- ${str(x, "slug")}: ${str(x, "description_en") || "(empty)"}`
          ),
          "",
          "Published titles:",
          ...content.map((x) => `- ${str(x, "content_key")}: ${str(x, "title")}`),
        ].join("\n"),
        metaDrafts.length
          ? `Ready-to-review SEO Meta Drafts (zero external AI used):\n\n${metaDrafts.join("\n\n")}`
          : "All inspected product descriptions meet the >=80 character baseline. Monitor Search Console queries for new FAQ opportunities.",
        [
          ...(shortDesc.length
            ? [`Expand ${shortDesc.length} short product description(s) using factual origin & method details.`]
            : []),
          ...(duplicateCount > 0
            ? [`De-duplicate ${duplicateCount} repeated product description group(s).`]
            : []),
          "Use Search Console evidence before claiming ranking gains.",
        ],
        products.length ? [] : ["No active product catalogue returned."]
      );
    }

    case "sales-manager": {
      const b2b = rows(d, "b2b_enquiry_aggregates");
      const corp = rows(d, "corporate_enquiry_aggregates");
      const openRows = b2b.filter(
        (x) => !["closed", "rejected", "completed"].includes(str(x, "status"))
      );
      const openCount = openRows.reduce((a, x) => a + num(x.enquiry_count), 0);
      const qty = b2b.reduce((a, x) => a + num(x.requested_quantity), 0);
      const largeVolume = openRows.filter((x) => num(x.requested_quantity) >= 25);

      return makeResult(
        `Sales pipeline: ${openCount} open B2B enquiries (${qty} requested units); ${corp.reduce((a, x) => a + num(x.enquiry_count), 0)} corporate enquiries; ${largeVolume.length} bulk tier group(s).`,
        [
          "B2B pipeline:",
          ...b2b.map(
            (x) =>
              `- ${str(x, "status")}: ${num(x.enquiry_count)} enquiries, ${num(x.requested_quantity)} units`
          ),
          "",
          "Corporate enquiries:",
          ...formatGroupedCounts(corp, "status", "enquiry_count"),
        ].join("\n"),
        [
          "B2B / Corporate Qualification Checklist (read-only — no outreach sent):",
          "[ ] Confirm target delivery city, packaging format (jar/gift box), and required date.",
          "[ ] Verify current batch stock before quoting lead times.",
          "[ ] Apply owner-approved wholesale tier pricing and GST invoicing details.",
        ].join("\n"),
        [
          ...(largeVolume.length
            ? [`Fast-track ${largeVolume.length} bulk enquiry group(s) (>=25 units) for owner quote review.`]
            : []),
          "Confirm stock and commercial terms before commitments.",
        ],
        b2b.length || corp.length ? [] : ["No enquiry aggregates returned."]
      );
    }

    case "product-manager": {
      const products = rows(d, "catalogue");
      const incomplete = products.filter(
        (x) =>
          !str(x, "description_en") ||
          !str(x, "storage_instructions") ||
          !str(x, "production_method")
      );
      const zeroPrice = products.filter((x) => num(x.price_inr) <= 0);
      const completenessPct = pct(products.length - incomplete.length, products.length);

      return makeResult(
        `Catalogue completeness: ${completenessPct}% (${products.length - incomplete.length}/${products.length} complete); ${incomplete.length} missing facts; ${zeroPrice.length} zero-price alert(s).`,
        [
          ...products.map((x) => {
            const gaps: string[] = [];
            if (!str(x, "description_en")) gaps.push("desc");
            if (!str(x, "production_method")) gaps.push("method");
            if (!str(x, "storage_instructions")) gaps.push("storage");
            if (num(x.price_inr) <= 0) gaps.push("PRICE=0");
            return `- ${str(x, "slug")} / ${str(x, "sku")}: stock=${num(x.stock_qty)}, price=${inr(num(x.price_inr))}${gaps.length ? ` [missing: ${gaps.join(", ")}]` : " [OK]"}`;
          }),
        ].join("\n") || "No catalogue rows.",
        "Product data-quality report only. No catalogue field, price or stock quantity was changed.",
        [
          ...(zeroPrice.length
            ? [`URGENT: Review ${zeroPrice.length} zero-price SKU(s) before keeping them live.`]
            : []),
          ...(incomplete.length
            ? [`Fill missing descriptions, production methods, and storage instructions for ${incomplete.length} row(s).`]
            : []),
          "Require owner approval for product copy and all price changes.",
        ],
        products.length ? [] : ["No active catalogue rows returned."]
      );
    }

    default:
      return null;
  }
}
