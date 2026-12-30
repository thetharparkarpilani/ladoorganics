/**
 * Deterministic zero-API commerce, fulfilment, procurement & finance agents.
 */
import {
  ageDays,
  clampScore,
  formatCounts,
  formatGroupedCounts,
  inr,
  makeResult,
  num,
  pct,
  rows,
  str,
  type AgentTaskInput,
  type AgentTaskResult,
  type Row,
} from "./shared.ts";

function scoreOrderRisk(order: Row, now: number): { score: number; flags: string[] } {
  const flags: string[] = [];
  let score = 0;
  const age = ageDays(order.created_at, now);
  const total = num(order.total_inr);
  const method = str(order, "payment_method").toLowerCase();
  const payment = str(order, "payment_status").toLowerCase();
  const status = str(order, "status").toLowerCase();

  if (status === "pending_confirmation") {
    if (age >= 2) {
      score += 40;
      flags.push(`stale_${age}d`);
    } else if (age >= 1) {
      score += 20;
      flags.push("age_1d");
    }
  }
  if (method === "manual_upi" && ["awaiting_manual_payment", "payment_submitted"].includes(payment)) {
    score += 30;
    flags.push("upi_unverified");
  }
  if (method === "cash_on_delivery" && status === "pending_confirmation") {
    score += 15;
    flags.push("cod_confirm_needed");
  }
  if (total >= 5000) {
    score += 20;
    flags.push("high_value");
  }
  return { score: Math.min(100, score), flags };
}

export function runCommerceAgent(input: AgentTaskInput, now: number): AgentTaskResult | null {
  const d = input.context;

  switch (input.agentKey) {
    case "order-manager": {
      const orders = rows(d, "recent_orders");
      const pending = orders.filter((x) => str(x, "status") === "pending_confirmation");
      const stale = pending.filter((x) => ageDays(x.created_at, now) >= 2);
      const totalPending = pending.reduce((sum, x) => sum + num(x.total_inr), 0);
      const scored = pending
        .map((x) => ({ row: x, ...scoreOrderRisk(x, now) }))
        .sort((a, b) => b.score - a.score);
      const highRisk = scored.filter((x) => x.score >= 50);

      const templateLines = scored.slice(0, 5).map(({ row, score, flags }) => {
        const orderNo = str(row, "order_number") || str(row, "id").slice(0, 8);
        const amt = inr(num(row.total_inr));
        const method = str(row, "payment_method") || "payment";
        return `Order ${orderNo} (risk ${score}/100 | ${amt} | ${method}${flags.length ? ` | ${flags.join(", ")}` : ""}): "Namaste! Confirming your Lado Organics order ${orderNo} (${amt}). Reply YES or share your UPI UTR so our Pilani farm can dispatch fresh."`;
      });

      return makeResult(
        `${orders.length} recent orders checked; ${pending.length} pending confirmation (${inr(totalPending)}); ${stale.length} pending for at least two days; ${highRisk.length} high-risk.`,
        [
          "Statuses:",
          ...formatCounts(orders, "status"),
          "",
          "Payment methods:",
          ...formatCounts(orders, "payment_method"),
          "",
          "Risk-scored pending orders:",
          ...(scored.length
            ? scored.map(
                ({ row, score, flags }) =>
                  `- ${str(row, "order_number")} | risk=${score}/100 | ${inr(num(row.total_inr))} | ${str(row, "payment_method")} | ${ageDays(row.created_at, now)}d${flags.length ? ` [${flags.join(", ")}]` : ""}`
              )
            : ["- None pending confirmation."]),
        ].join("\n"),
        templateLines.length
          ? `Read-only order exception & follow-up templates (no messages sent, no PII logged):\n\n${templateLines.join("\n")}`
          : "Read-only order exception report. No payment, order status, customer or inventory record was changed.",
        [
          ...(highRisk.length
            ? [`Prioritize ${highRisk.length} high-risk pending orders (score >= 50) first.`]
            : []),
          ...(stale.length
            ? [`Escalate ${stale.length} stale pending-confirmation orders (>= 2 days) for owner review.`]
            : []),
          ...(pending.length
            ? ["Verify payment/UTR and customer confirmation evidence before fulfilment."]
            : ["No pending-confirmation orders in this recent-order sample."]),
        ],
        orders.length
          ? []
          : ["No recent orders returned; this does not prove the full order table is empty."]
      );
    }

    case "inventory-manager": {
      const items = rows(d, "inventory");
      const zero = items.filter((x) => num(x.stock_qty) <= 0);
      const critical = items.filter((x) => num(x.stock_qty) > 0 && num(x.stock_qty) <= 2);
      const low = items.filter((x) => num(x.stock_qty) > 2 && num(x.stock_qty) <= 5);
      const affected = [...zero, ...critical, ...low].sort(
        (a, b) => num(a.stock_qty) - num(b.stock_qty)
      );

      const reorderLines = affected.map((x) => {
        const current = Math.max(0, num(x.stock_qty));
        const dailyRate = num(x.daily_sales_rate);
        const suggestedQty =
          dailyRate > 0
            ? Math.max(10, Math.ceil(dailyRate * 21 - current))
            : current <= 0
              ? 20
              : 15 - current;
        const daysCover = dailyRate > 0 ? Math.floor(current / dailyRate) : null;
        return `- ${str(x, "name_en")} / ${str(x, "label")} (${str(x, "sku")}): stock=${current}${daysCover !== null ? ` (~${daysCover}d cover)` : ""} | suggested batch=${suggestedQty} units`;
      });

      const healthyCount = Math.max(0, items.length - affected.length);
      const healthScore = clampScore(
        100 - zero.length * 18 - critical.length * 10 - low.length * 5
      );

      return makeResult(
        `${items.length} active variants checked; ${zero.length} out of stock; ${critical.length} critical (1–2); ${low.length} low stock (3–5); health ${healthScore}/100.`,
        [
          `Stock Health Score: ${healthScore}/100 (${healthyCount}/${items.length} variants healthy)`,
          "",
          "Priority replenishment sheet:",
          ...(reorderLines.length ? reorderLines : ["No low-stock variants found."]),
        ].join("\n"),
        reorderLines.length
          ? `Read-only Batch Production Request Draft (for owner approval — no stock altered):\n${reorderLines.join("\n")}`
          : "Read-only stock exceptions. No inventory quantity or purchase record was changed.",
        [
          ...(zero.length
            ? [`Verify physical stock immediately for ${zero.length} zero-stock variant(s).`]
            : []),
          ...(critical.length
            ? [`Schedule urgent small-batch restock for ${critical.length} critical variant(s) (1–2 left).`]
            : []),
          ...(low.length
            ? [`Prepare owner-reviewed replenishment decisions for ${low.length} low-stock variant(s).`]
            : []),
          ...(affected.length === 0 ? ["No low-stock exception found."] : []),
        ],
        items.length ? [] : ["No active variants returned."]
      );
    }

    case "shipping-manager": {
      const fulfil = rows(d, "fulfilment_status");
      const payments = rows(d, "payment_status");
      const totalOrders = fulfil.reduce((a, x) => a + num(x.order_count), 0);
      const open = fulfil
        .filter((x) => !["delivered", "cancelled", "refunded"].includes(str(x, "status")))
        .reduce((a, x) => a + num(x.order_count), 0);
      const processing = fulfil
        .filter((x) => ["paid", "processing"].includes(str(x, "status")))
        .reduce((a, x) => a + num(x.order_count), 0);
      const paymentHeld = payments
        .filter((x) => ["awaiting_manual_payment", "payment_submitted"].includes(str(x, "payment_status")))
        .reduce((a, x) => a + num(x.order_count), 0);
      const backlogPct = pct(open, totalOrders);

      return makeResult(
        `Fulfilment snapshot: ${open} open orders (${backlogPct}% backlog); ${processing} ready-to-pack; ${paymentHeld} held on payment verification.`,
        [
          "Fulfilment status groups:",
          ...formatGroupedCounts(fulfil, "status", "order_count"),
          "",
          "Payment status groups:",
          ...formatGroupedCounts(payments, "payment_status", "order_count"),
          "",
          `Dispatch Readiness: ready_to_pack=${processing} | payment_held=${paymentHeld}`,
        ].join("\n"),
        [
          "Daily Packing & Courier Handoff Checklist (read-only — no carrier booked):",
          `[ ] Verify UTR / payment clearance for ${paymentHeld} held order(s).`,
          `[ ] Print packing slips for ${processing} confirmed/processing order(s).`,
          "[ ] Double-check batch code labels, glass jar cushioning, and seal integrity.",
          "[ ] Record tracking IDs and send customer WhatsApp updates after pickup.",
        ].join("\n"),
        [
          ...(paymentHeld > 0
            ? [`Hold dispatch for ${paymentHeld} unverified manual-payment order(s) until UTR matches.`]
            : []),
          ...(processing > 0
            ? [`Prioritize packing and courier handoff for ${processing} ready order(s).`]
            : []),
          "Reconcile confirmed orders with dispatch evidence before booking carriers.",
        ],
        fulfil.length ? [] : ["No fulfilment status rows returned."]
      );
    }

    case "returns-manager": {
      const returns = rows(d, "return_reason_aggregates");
      const active = returns.filter(
        (x) => !["resolved", "rejected", "closed", "refunded"].includes(str(x, "status"))
      );
      const unresolved = active.reduce((a, x) => a + num(x.request_count), 0);
      const urgent = active.filter((x) =>
        /damage|leak|break|spoil|quality|wrong|expired|bad/i.test(str(x, "reason"))
      );
      const urgentCount = urgent.reduce((a, x) => a + num(x.request_count), 0);

      const triageLines = active.map((x) => {
        const reason = str(x, "reason") || "unspecified";
        const isUrgent = /damage|leak|break|spoil|quality|wrong|expired|bad/i.test(reason);
        const sla = isUrgent ? "URGENT (24h)" : "STANDARD (72h)";
        return `- [${sla}] ${str(x, "status")} / ${reason}: ${num(x.request_count)} request(s)`;
      });

      return makeResult(
        `Returns triage: ${unresolved} unresolved request(s) (${urgentCount} urgent food-safety/damage); ${returns.length} status/reason group(s).`,
        triageLines.length ? triageLines.join("\n") : "No unresolved return requests.",
        [
          "Policy Evidence Checklist (read-only — no refund or restock executed):",
          "[ ] Unboxing photo/video showing jar seal & outer packaging condition.",
          "[ ] Batch code verification against production record.",
          "[ ] Confirm replacement vs partial/full refund eligibility before owner approval.",
          "[ ] Keep physical receipt check and restock decision separate from refund.",
        ].join("\n"),
        [
          ...(urgentCount > 0
            ? [`Escalate ${urgentCount} urgent damage/quality return(s) within 24h and notify Quality & Compliance.`]
            : []),
          "Review each request against policy and physical receipt evidence.",
          "Keep refunds and restocking as separately owner-authorised operations.",
        ],
        returns.length ? [] : ["No return aggregates returned."]
      );
    }

    case "supplier-manager": {
      const suppliers = rows(d, "supplier_directory");
      const active = suppliers.filter((x) => x.is_active === true);
      const missingGst = active.filter((x) =>
        x.has_gst !== undefined ? x.has_gst !== true : !str(x, "gst_number")
      );
      const missingContact = active.filter((x) => {
        const missingPhone = x.has_phone !== undefined ? x.has_phone !== true : !str(x, "phone");
        const missingEmail = x.has_email !== undefined ? x.has_email !== true : !str(x, "email");
        return missingPhone && missingEmail;
      });

      const byCategory = new Map<string, number>();
      for (const sRow of active) {
        const cat = str(sRow, "category") || "uncategorized";
        byCategory.set(cat, (byCategory.get(cat) || 0) + 1);
      }
      const singleSource = [...byCategory.entries()].filter(([, cnt]) => cnt === 1);

      return makeResult(
        `Supplier audit: ${active.length}/${suppliers.length} active; ${missingGst.length} missing GST; ${singleSource.length} single-source category risk(s).`,
        [
          ...suppliers.map(
            (x) =>
              `- ${str(x, "name")} (${str(x, "category") || "general"}): ${x.is_active === true ? "active" : "inactive"}${((x.has_gst !== undefined ? x.has_gst !== true : !str(x, "gst_number")) && x.is_active === true) ? " [no GST]" : ""}`
          ),
          "",
          ...(singleSource.length
            ? [
                "Single-source concentration risk:",
                ...singleSource.map(([cat]) => `- ${cat}: only 1 active vendor`),
              ]
            : ["No single-source category concentration detected."]),
        ].join("\n"),
        [
          "Purchase Enquiry Checklist (read-only — no supplier contacted):",
          "[ ] Confirm current unit rate, MOQ, GST invoice availability, and lead time.",
          "[ ] Request updated quality/food-grade packaging certificate where applicable.",
          "[ ] Add backup vendors for single-source categories to reduce stockout risk.",
        ].join("\n"),
        [
          ...(singleSource.length
            ? [`Identify backup vendors for ${singleSource.length} single-source category(ies).`]
            : []),
          ...(missingContact.length
            ? [`Update phone/email records for ${missingContact.length} active supplier(s).`]
            : []),
          "Require owner approval before any purchase commitment.",
        ],
        suppliers.length ? [] : ["No supplier records returned."]
      );
    }

    case "finance-analyst": {
      const months = rows(d, "monthly_order_totals");
      const refunds = rows(d, "refund_totals");
      const expenses = rows(d, "expense_totals");
      const gross = months.reduce((a, x) => a + num(x.order_total_inr), 0);
      const totalOrders = months.reduce((a, x) => a + num(x.order_count), 0);
      const refund = refunds.reduce((a, x) => a + num(x.refunded_inr), 0);
      const expense = expenses.reduce((a, x) => a + num(x.expense_inr), 0);
      const netProxy = gross - refund - expense;
      const aov = totalOrders > 0 ? gross / totalOrders : 0;
      const refundRate = pct(refund, gross);
      const expenseRatio = pct(expense, gross);

      let momNote = "Insufficient history for MoM comparison.";
      if (months.length >= 2) {
        const latest = num(months[0].order_total_inr);
        const prev = num(months[1].order_total_inr);
        if (prev > 0) {
          const delta = Math.round(((latest - prev) / prev) * 100);
          momNote = `${delta >= 0 ? "+" : ""}${delta}% vs prior month (${inr(latest)} vs ${inr(prev)})`;
        }
      }

      return makeResult(
        `Finance snapshot: ${inr(gross)} gross order value (${totalOrders} orders, AOV ${inr(aov)}); ${refundRate}% refund rate; ${expenseRatio}% expense ratio.`,
        [
          `MoM Trend: ${momNote}`,
          `Average Order Value (AOV): ${inr(aov)}`,
          `Refund Rate: ${refundRate}% (${inr(refund)})`,
          `Expense Ratio: ${expenseRatio}% (${inr(expense)})`,
          `Cash Proxy (Gross − Refunds − Expenses): ${inr(netProxy)} (management metric, NOT statutory accounting profit)`,
          "",
          "Monthly order totals:",
          ...months.map(
            (x) => `- ${str(x, "month")}: ${inr(num(x.order_total_inr))} / ${num(x.order_count)} orders`
          ),
        ].join("\n"),
        "Management summary only. No accounting entries, payment, refund or bank data was changed.",
        [
          ...(refundRate >= 5
            ? [`Investigate elevated refund rate (${refundRate}% — above 5% watch threshold).`]
            : []),
          ...(expenseRatio >= 65
            ? [`Review expense ratio (${expenseRatio}% of gross order value — above 65% watch threshold).`]
            : []),
          "Reconcile gateway settlements, COD, taxes, COGS and refunds before treating this as profit.",
          "Have an accountant review statutory reporting.",
        ],
        months.length ? [] : ["No monthly order totals returned."]
      );
    }

    default:
      return null;
  }
}
