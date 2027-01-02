import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getAdminActor } from "@/lib/admin-auth";
import { REFERRAL_REWARD_POINTS } from "@/lib/referrals";
import { sendCustomerWebPush } from "@/lib/web-push";
import { enforceRateLimit } from "@/lib/rate-limit";
import { waitUntil } from "@vercel/functions";

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const ORDER_STATUSES = new Set([
  "pending_confirmation",
  "paid",
  "processing",
  "shipped",
  "delivered",
  "cancelled",
  "refunded"
]);

async function creditPendingReferralIfEligible(
  client: { query: (sql: string, params?: unknown[]) => Promise<{ rows: Record<string, unknown>[] }> },
  orderId: string,
  orderNumber?: string
) {
  await client.query("SAVEPOINT referral_credit");
  try {
    const refRes = await client.query(
      `UPDATE referrals
          SET status = 'credited',
              points_awarded = $2,
              credited_at = NOW()
        WHERE order_id = $1 AND status = 'pending'
      RETURNING referrer_user_id, referral_code`,
      [orderId, REFERRAL_REWARD_POINTS]
    );
    const refRow = refRes.rows[0];
    if (refRow?.referrer_user_id) {
      await client.query(
        `INSERT INTO loyalty_ledgers (user_id, points, transaction_type, description)
         VALUES ($1, $2, 'earned_referral', $3)`,
        [
          refRow.referrer_user_id,
          REFERRAL_REWARD_POINTS,
          `Referral reward (${String(refRow.referral_code || "CODE")}) for order ${orderNumber || orderId}`,
        ]
      );
    }
    await client.query("RELEASE SAVEPOINT referral_credit");
  } catch {
    await client.query("ROLLBACK TO SAVEPOINT referral_credit").catch(() => undefined);
  }
}

async function cancelPendingReferral(
  client: { query: (sql: string, params?: unknown[]) => Promise<unknown> },
  orderId: string
) {
  await client.query("SAVEPOINT referral_cancel");
  try {
    await client.query(
      "UPDATE referrals SET status = 'cancelled' WHERE order_id = $1 AND status = 'pending'",
      [orderId]
    );
    await client.query("RELEASE SAVEPOINT referral_cancel");
  } catch {
    await client.query("ROLLBACK TO SAVEPOINT referral_cancel").catch(() => undefined);
  }
}

const BOOKING_STATUSES = new Set(["pending", "confirmed", "cancelled", "completed"]);
const SPONSORSHIP_STATUSES = new Set(["pending", "active", "paused", "cancelled"]);

export async function POST(req: NextRequest) {
  const rateLimited = await enforceRateLimit(req, "admin_records", 60, 600);
  if (rateLimited) return rateLimited;
  const actor = await getAdminActor(req, "operations");
  if (!actor) {
    return NextResponse.json(
      { error: "Unauthorized: valid administrator session required." },
      { status: 401 }
    );
  }

  try {
    const body = await req.json().catch(() => null);
    const action = typeof body?.action === "string" ? body.action.trim() : "";
    if (["record_refund", "confirm_cod_payment", "confirm_manual_upi_payment"].includes(action)) {
      const financeActor = await getAdminActor(req, "finance");
      if (!financeActor) {
        return NextResponse.json({ error: "Finance permission is required for payment confirmation and refunds." }, { status: 403 });
      }
    }
    if (action === "create_batch" && body?.approveBatch === true && actor.role !== "owner" && actor.role !== "manager") return NextResponse.json({ error: "Only the owner or manager can publish a verified batch." }, { status: 403 });

    if (action === "create_batch") {
      const batchCode = typeof body?.batchCode === "string" ? body.batchCode.trim().toUpperCase() : "";
      const productSlug = typeof body?.productSlug === "string" ? body.productSlug.trim() : "";
      const productName = typeof body?.productName === "string" ? body.productName.trim() : "";
      const variantLabel = typeof body?.variantLabel === "string" ? body.variantLabel.trim() : "";
      const productionDate = typeof body?.productionDate === "string" ? body.productionDate.trim() : "";
      const packagingDate = typeof body?.packagingDate === "string" ? body.packagingDate.trim() : "";
      const productionProcess =
        typeof body?.productionProcess === "string" ? body.productionProcess.trim() : "";
      const qualityChecks = typeof body?.qualityChecks === "string" ? body.qualityChecks.trim() : "";
      const storageInstructions =
        typeof body?.storageInstructions === "string" ? body.storageInstructions.trim() : "";
      const bestBeforeDate = typeof body?.bestBeforeDate === "string" ? body.bestBeforeDate.trim() : "";
      const labReportUrl =
        typeof body?.labReportUrl === "string" && body.labReportUrl.trim().startsWith("https://")
          ? body.labReportUrl.trim()
          : null;

      if (!batchCode || !productName || !productionDate || !productionProcess || !qualityChecks || !storageInstructions) {
        return NextResponse.json(
          {
            error:
              "Batch code, product name, production date, production process, quality checks, and storage instructions are required."
          },
          { status: 400 }
        );
      }

      const isValidIsoDate = (value: string) => {
        if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
        const [y, m, d] = value.split("-").map(Number);
        const utc = new Date(Date.UTC(y, m - 1, d));
        return !Number.isNaN(utc.getTime()) && utc.toISOString().slice(0, 10) === value;
      };
      if (!isValidIsoDate(productionDate)) {
        return NextResponse.json(
          { error: "Production date must be a valid YYYY-MM-DD date." },
          { status: 400 }
        );
      }
      if (packagingDate && !isValidIsoDate(packagingDate)) {
        return NextResponse.json(
          { error: "Packaging date must be a valid YYYY-MM-DD date." },
          { status: 400 }
        );
      }
      if (bestBeforeDate && !isValidIsoDate(bestBeforeDate)) {
        return NextResponse.json(
          { error: "Best-before date must be a valid YYYY-MM-DD date." },
          { status: 400 }
        );
      }

      // Only the owner or a manager may modify a batch that is already published;
      // other operations staff must not be able to edit or unpublish verified batches.
      if (actor.role !== "owner" && actor.role !== "manager") {
        const existingBatch = await db.query("SELECT is_approved FROM product_batches WHERE batch_code = $1 LIMIT 1", [batchCode]);
        if (existingBatch.rows[0]?.is_approved === true) {
          return NextResponse.json({ error: "This batch is already published. Only the owner or a manager can change it." }, { status: 403 });
        }
      }

      const res = await db.query(
        `INSERT INTO product_batches (
          batch_code, product_slug, product_name, variant_label,
          production_date, packaging_date, origin_location,
          production_process, quality_checks, lab_report_url,
          storage_instructions, best_before_date, is_approved
        ) VALUES ($1, $2, $3, $4, $5::date, $6, 'Pilani, Jhunjhunu, Rajasthan', $7, $8, $9, $10, $11, $12)
        ON CONFLICT (batch_code) DO UPDATE SET
          product_slug = EXCLUDED.product_slug,
          product_name = EXCLUDED.product_name,
          variant_label = EXCLUDED.variant_label,
          production_date = EXCLUDED.production_date,
          packaging_date = EXCLUDED.packaging_date,
          production_process = EXCLUDED.production_process,
          quality_checks = EXCLUDED.quality_checks,
          lab_report_url = EXCLUDED.lab_report_url,
          storage_instructions = EXCLUDED.storage_instructions,
          best_before_date = EXCLUDED.best_before_date,
          is_approved = EXCLUDED.is_approved
        RETURNING id, batch_code, product_name, variant_label`,
        [
          batchCode,
          productSlug,
          productName,
          variantLabel,
          productionDate,
          packagingDate || null,
          productionProcess,
          qualityChecks,
          labReportUrl,
          storageInstructions,
          bestBeforeDate || null,
          body?.approveBatch === true
        ]
      );

      await db.query(
        `INSERT INTO audit_logs (action, entity_type, entity_id, metadata)
         VALUES ($3, 'product_batch', $1, $2::jsonb)`,
        [res.rows[0].id, JSON.stringify({ batchCode, productName, variantLabel, approved: body?.approveBatch === true, actor: actor.email }), body?.approveBatch === true ? 'BATCH_PUBLISHED' : 'BATCH_DRAFT_CREATED']
      );

      return NextResponse.json({ ok: true, batch: res.rows[0] }, { status: 201 });
    }

    if (action === "update_order_status") {
      const id = typeof body?.id === "string" ? body.id.trim() : "";
      const status = typeof body?.status === "string" ? body.status.trim() : "";
      if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id) ||
          !ORDER_STATUSES.has(status) || status === "paid" || status === "refunded") {
        return NextResponse.json({ error: "Choose a valid workflow status. Payments must be confirmed through the payment controls." }, { status: 400 });
      }
      const client = await db.getClient();
      try {
        await client.query("BEGIN");
        const current = await client.query(
          "SELECT id, order_number, status, payment_status, payment_method, coupon_code FROM orders WHERE id = $1 FOR UPDATE",
          [id]
        );
        if (!current.rows[0]) {
          await client.query("ROLLBACK");
          return NextResponse.json({ error: "Order not found." }, { status: 404 });
        }
        const previousStatus = String(current.rows[0].status);
        const allowedTransitions: Record<string, string[]> = {
          pending_confirmation: ["processing", "cancelled"],
          paid: ["processing"],
          processing: ["shipped", "cancelled"],
          shipped: ["delivered"],
          delivered: [],
          cancelled: [],
          refunded: [],
        };
        if (!(allowedTransitions[previousStatus] || []).includes(status)) {
          await client.query("ROLLBACK");
          return NextResponse.json({ error: "That order status transition is not permitted. Cancelled and completed orders cannot be reopened." }, { status: 409 });
        }
        if (status === "processing" &&
            current.rows[0].payment_method === "manual_upi" &&
            current.rows[0].payment_status !== "paid") {
          await client.query("ROLLBACK");
          return NextResponse.json({ error: "Manual UPI payment must be verified by a finance-authorized user before an order can enter processing." }, { status: 409 });
        }
        if (status === "cancelled" && ["shipped", "delivered", "refunded"].includes(previousStatus)) {
          await client.query("ROLLBACK");
          return NextResponse.json({ error: "A shipped, delivered or refunded order cannot be cancelled here. Contact the owner to resolve it." }, { status: 409 });
        }
        if (status === "cancelled" && ["paid", "partially_refunded", "refunded", "payment_submitted"].includes(String(current.rows[0].payment_status))) {
          await client.query("ROLLBACK");
          return NextResponse.json({ error: "This order has a recorded or submitted payment. Resolve payment verification or refund first; stock will not be restored automatically." }, { status: 409 });
        }
        if (status === "cancelled" && previousStatus !== "cancelled") {
          const released = await client.query(
            "UPDATE orders SET status = 'cancelled', inventory_released_at = NOW() WHERE id = $1 AND inventory_released_at IS NULL RETURNING id",
            [id]
          );
          if (released.rowCount) {
            await client.query(
              `UPDATE product_variants pv
                  SET stock_qty = pv.stock_qty + oi.quantity
                 FROM order_items oi
                WHERE oi.order_id = $1 AND pv.sku = oi.variant_sku`,
              [id]
            );
            await client.query(
              "INSERT INTO inventory_movements(product_variant_id,movement_type,quantity_delta,reference_type,reference_id,note,created_by) " +
              "SELECT pv.id,'order_cancelled',oi.quantity,'order',$1,'Stock restored after order cancellation',$2 FROM order_items oi JOIN product_variants pv ON pv.sku=oi.variant_sku WHERE oi.order_id=$3::uuid",
              [id, actor.email || "admin", id]
            );
          } else {
            await client.query("UPDATE orders SET status = 'cancelled' WHERE id = $1", [id]);
          }
          await cancelPendingReferral(client, id);
          const couponCode = String(current.rows[0].coupon_code || "").trim();
          const deletedRedemption = await client.query(
            "DELETE FROM coupon_redemptions WHERE order_id = $1::uuid RETURNING coupon_id",
            [id]
          );
          if (deletedRedemption.rows.length > 0) {
            await client.query(
              "UPDATE discount_coupons SET uses_count = GREATEST(0, uses_count - 1) WHERE id = $1::uuid",
              [deletedRedemption.rows[0].coupon_id]
            );
          } else if (couponCode) {
            await client.query(
              "UPDATE discount_coupons SET uses_count = GREATEST(0, uses_count - 1) WHERE UPPER(code) = UPPER($1)",
              [couponCode]
            );
          }
        } else {
          await client.query("UPDATE orders SET status = $2 WHERE id = $1", [id, status]);
          if (status === "delivered" || status === "paid") {
            await creditPendingReferralIfEligible(client, id);
          }
        }
        await client.query(
          `INSERT INTO audit_logs (action, entity_type, entity_id, metadata)
           VALUES ('ORDER_STATUS_UPDATED', 'order', $1, $2::jsonb)`,
          [id, JSON.stringify({ previousStatus, status, inventoryRestored: status === "cancelled" && previousStatus !== "cancelled", actor: actor.email })]
        );
        const updated = await client.query("SELECT id, order_number, status, payment_status, user_id FROM orders WHERE id = $1", [id]);
        await client.query("COMMIT");
        if (updated.rows[0]?.user_id) {
          waitUntil(sendCustomerWebPush(String(updated.rows[0].user_id), {
            title: "Lado Organics Order Update",
            body: `Order ${String(updated.rows[0].order_number || id)} is now ${status.replace(/_/g, " ")}.`,
            url: "/dashboard/orders",
          }));
        }
        return NextResponse.json({ ok: true, order: updated.rows[0] });
      } catch (error) {
        await client.query("ROLLBACK").catch(() => undefined);
        throw error;
      } finally {
        client.release();
      }
    }

    if (["approve_return", "reject_return", "receive_return", "record_refund"].includes(action)) {
      const id = typeof body?.id === "string" ? body.id.trim() : "";
      if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id)) {
        return NextResponse.json({ error: "A valid order UUID is required." }, { status: 400 });
      }
      const client = await db.getClient();
      try {
        await client.query("BEGIN");
        const found = await client.query(
          "SELECT r.id, r.order_id, r.status AS return_status, r.inventory_restocked_at, o.order_number, o.total_inr, o.payment_status, o.payment_method FROM order_returns r JOIN orders o ON o.id = r.order_id WHERE r.order_id = $1 FOR UPDATE OF r, o",
          [id]
        );
        if (!found.rows[0]) {
          await client.query("ROLLBACK");
          return NextResponse.json({ error: "No return request exists for this order." }, { status: 404 });
        }
        const record = found.rows[0];
        if (action === "approve_return" || action === "reject_return") {
          if (record.return_status !== "requested") {
            await client.query("ROLLBACK");
            return NextResponse.json({ error: "This return request has already been reviewed." }, { status: 409 });
          }
          const next = action === "approve_return" ? "approved" : "rejected";
          await client.query("UPDATE order_returns SET status = $2, reviewed_at = NOW(), reviewed_by = $3 WHERE id = $1", [record.id, next, actor.email || "admin"]);
          await client.query("INSERT INTO audit_logs (action, entity_type, entity_id, metadata) VALUES ($1, 'order_return', $2, $3::jsonb)", [action.toUpperCase(), record.id, JSON.stringify({ orderNumber: record.order_number, actor: actor.email })]);
          await client.query("COMMIT");
          return NextResponse.json({ ok: true, status: next });
        }
        if (action === "receive_return") {
          if (record.return_status !== "approved") {
            await client.query("ROLLBACK");
            return NextResponse.json({ error: "Only an approved return can be marked received." }, { status: 409 });
          }
          const restock = body?.restock === true;
          await client.query(
            "UPDATE order_returns SET status = 'received', received_at = NOW(), inventory_restocked_at = CASE WHEN $2 THEN NOW() ELSE NULL END WHERE id = $1",
            [record.id, restock]
          );
          if (restock) {
            await client.query(
              `UPDATE product_variants pv SET stock_qty = pv.stock_qty + oi.quantity
                 FROM order_items oi JOIN order_returns r ON r.order_id = oi.order_id
                WHERE r.id = $1 AND pv.sku = oi.variant_sku`,
              [record.id]
            );
            await client.query(
              "INSERT INTO inventory_movements(product_variant_id,movement_type,quantity_delta,reference_type,reference_id,note,created_by) " +
              "SELECT pv.id,'return_restock',oi.quantity,'order_return',$1,'Returned items received and approved for restocking',$2 FROM order_items oi JOIN product_variants pv ON pv.sku=oi.variant_sku WHERE oi.order_id=$3",
              [record.id,actor.email || "admin",id]
            );
          }
          await client.query("INSERT INTO audit_logs (action, entity_type, entity_id, metadata) VALUES ('RETURN_RECEIVED', 'order_return', $1, $2::jsonb)", [record.id, JSON.stringify({ orderNumber: record.order_number, inventoryRestocked: restock, actor: actor.email })]);
          await client.query("COMMIT");
          return NextResponse.json({ ok: true, status: "received", inventoryRestocked: restock });
        }
        const amount = Number(body?.amountInr);
        const reference = typeof body?.reference === "string" ? body.reference.trim().slice(0, 120) : "";
        const method = typeof body?.refundMethod === "string" ? body.refundMethod : "";
        if (!Number.isSafeInteger(amount) || amount <= 0 || !reference || !["upi", "bank_transfer", "cash"].includes(method)) {
          await client.query("ROLLBACK");
          return NextResponse.json({ error: "Enter a valid refund amount, refund method and transaction/reference number." }, { status: 400 });
        }
        if (!["paid", "partially_refunded"].includes(String(record.payment_status))) {
          await client.query("ROLLBACK");
          return NextResponse.json({ error: "Only money already recorded as received can be refunded. COD must first be collected." }, { status: 409 });
        }
        const sums = await client.query("SELECT COALESCE(SUM(amount_inr), 0)::int AS refunded FROM order_refunds WHERE order_id = $1", [id]);
        const remaining = Number(record.total_inr) - Number(sums.rows[0]?.refunded || 0);
        if (amount > remaining) {
          await client.query("ROLLBACK");
          return NextResponse.json({ error: `Refund exceeds the remaining refundable balance of ₹${remaining}.` }, { status: 409 });
        }
        const refund = await client.query(
          "INSERT INTO order_refunds (order_id, amount_inr, refund_method, reference, note, recorded_by) VALUES ($1,$2,$3,$4,$5,$6) RETURNING id, amount_inr, created_at",
          [id, amount, method, reference, typeof body?.note === "string" ? body.note.trim().slice(0, 500) : null, actor.email || "admin"]
        );
        const totalRefunded = Number(sums.rows[0]?.refunded || 0) + amount;
        const fullRefund = totalRefunded >= Number(record.total_inr);
        await client.query("UPDATE orders SET payment_status = $2, status = CASE WHEN $3 THEN 'refunded' ELSE status END WHERE id = $1", [id, fullRefund ? "refunded" : "partially_refunded", fullRefund]);
        if (fullRefund) await client.query("UPDATE payments SET status = 'refunded', event_type = 'manual_refund_recorded' WHERE order_id = $1 AND status = 'captured'", [id]);
        await client.query("INSERT INTO audit_logs (action, entity_type, entity_id, metadata) VALUES ('ORDER_REFUND_RECORDED', 'order', $1, $2::jsonb)", [id, JSON.stringify({ amountInr: amount, totalRefundedInr: totalRefunded, fullRefund, method, reference, actor: actor.email })]);
        await client.query("COMMIT");
        return NextResponse.json({ ok: true, refund: refund.rows[0], totalRefundedInr: totalRefunded, remainingInr: Number(record.total_inr) - totalRefunded, fullRefund });
      } catch (error) {
        await client.query("ROLLBACK").catch(() => undefined);
        throw error;
      } finally { client.release(); }
    }

    if (action === "confirm_cod_payment") {
      const id = typeof body?.id === "string" ? body.id.trim() : "";
      if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id)) {
        return NextResponse.json({ error: "A valid order UUID is required." }, { status: 400 });
      }
      const client = await db.getClient();
      try {
        await client.query("BEGIN");
        const updated = await client.query(
          `UPDATE orders SET payment_status = 'paid'
            WHERE id = $1 AND payment_method = 'cash_on_delivery'
              AND payment_status = 'pay_on_delivery'
              AND status IN ('delivered', 'processing', 'shipped')
            RETURNING id, order_number, status, payment_status`,
          [id]
        );
        if (!updated.rows[0]) {
          await client.query("ROLLBACK");
          return NextResponse.json({ error: "COD payment can only be recorded once the order is being fulfilled or delivered." }, { status: 409 });
        }
        await client.query(
          "UPDATE payments SET status = 'captured', event_type = 'cod_collected' WHERE order_id = $1 AND provider = 'cash_on_delivery' AND status = 'created'",
          [id]
        );
        await creditPendingReferralIfEligible(client, id, String(updated.rows[0].order_number || ""));
        await client.query(
          `INSERT INTO audit_logs (action, entity_type, entity_id, metadata)
           VALUES ('COD_PAYMENT_COLLECTED', 'order', $1, $2::jsonb)`,
          [id, JSON.stringify({ paymentStatus: "paid", actor: actor.email })]
        );
        await client.query("COMMIT");
        return NextResponse.json({ ok: true, order: updated.rows[0] });
      } catch (error) {
        await client.query("ROLLBACK").catch(() => undefined);
        throw error;
      } finally {
        client.release();
      }
    }

    if (action === "confirm_manual_upi_payment") {
      const id = typeof body?.id === "string" ? body.id.trim() : "";
      const reference = typeof body?.reference === "string" ? body.reference.trim().toUpperCase() : "";
      const amountInr = Number(body?.amountInr);
      if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id) ||
          !/^[A-Z0-9-]{6,80}$/.test(reference) || !Number.isSafeInteger(amountInr) || amountInr <= 0) {
        return NextResponse.json({ error: "Enter a valid order UUID, UPI transaction reference and received amount." }, { status: 400 });
      }
      const client = await db.getClient();
      try {
        await client.query("BEGIN");
        const order = await client.query(
          `SELECT id, order_number, total_inr, status, payment_status
             FROM orders WHERE id = $1 AND payment_method = 'manual_upi' FOR UPDATE`,
          [id]
        );
        if (!order.rows[0]) {
          await client.query("ROLLBACK");
          return NextResponse.json({ error: "Manual UPI order not found." }, { status: 404 });
        }
        if (!["awaiting_manual_payment", "payment_submitted"].includes(String(order.rows[0].payment_status)) ||
            order.rows[0].status === "cancelled") {
          await client.query("ROLLBACK");
          return NextResponse.json({ error: "This order is already processed or cancelled." }, { status: 409 });
        }
        // Serialize use of a UPI reference and reject a reference already attached
        // to another order, even if the optional unique-index migration is pending.
        await client.query("SELECT pg_advisory_xact_lock(hashtext($1))", ["manual-upi:" + reference]);
        const duplicateReference = await client.query(
          "SELECT order_id FROM payments WHERE provider = 'manual_upi' AND provider_payment_id = $1 FOR UPDATE",
          [reference]
        );
        if (duplicateReference.rows.some((row: { order_id: string }) => row.order_id !== id)) {
          await client.query("ROLLBACK");
          return NextResponse.json({ error: "This UPI transaction reference has already been used for another order." }, { status: 409 });
        }
        if (amountInr !== Number(order.rows[0].total_inr)) {
          await client.query("ROLLBACK");
          return NextResponse.json({ error: "The received amount must exactly match the order total." }, { status: 409 });
        }
        const payment = await client.query(
          `UPDATE payments SET provider_payment_id = $2, status = 'captured',
                  amount_inr = $3, verified_at = NOW(), event_type = 'manual_upi_verified'
            WHERE order_id = $1 AND provider = 'manual_upi' AND status = 'created'
              AND provider_payment_id IS NULL
            RETURNING id`,
          [id, reference, amountInr]
        );
        if (!payment.rows[0]) {
          await client.query("ROLLBACK");
          return NextResponse.json({ error: "No unverified payment row exists, or this UPI reference has already been used." }, { status: 409 });
        }
        const updated = await client.query(
          `UPDATE orders SET payment_status = 'paid',
              status = CASE WHEN status = 'pending_confirmation' THEN 'paid' ELSE status END
            WHERE id = $1 RETURNING id, order_number, status, payment_status`,
          [id]
        );
        await creditPendingReferralIfEligible(client, id, String(updated.rows[0]?.order_number || ""));
        await client.query(
          `INSERT INTO audit_logs (action, entity_type, entity_id, metadata)
           VALUES ('MANUAL_UPI_PAYMENT_VERIFIED', 'order', $1, $2::jsonb)`,
          [id, JSON.stringify({ paymentStatus: "paid", amountInr, transactionReference: reference, verifiedBy: actor.email })]
        );
        await client.query("COMMIT");
        return NextResponse.json({ ok: true, order: updated.rows[0] });
      } catch (error) {
        await client.query("ROLLBACK").catch(() => undefined);
        throw error;
      } finally {
        client.release();
      }
    }

    if (action === "update_booking_status") {
      const id = typeof body?.id === "string" ? body.id.trim() : "";
      const status = typeof body?.status === "string" ? body.status.trim() : "";
      if (!UUID_PATTERN.test(id) || !BOOKING_STATUSES.has(status)) {
        return NextResponse.json({ error: "Valid booking id and status are required." }, { status: 400 });
      }
      const res = await db.query(
        `UPDATE bookings SET status = $2 WHERE id = $1 RETURNING id, status`,
        [id, status]
      );
      if (res.rowCount === 0) {
        return NextResponse.json({ error: "Booking not found." }, { status: 404 });
      }
      await db.query(
        `INSERT INTO audit_logs (action, entity_type, entity_id, metadata)
         VALUES ('BOOKING_STATUS_UPDATED', 'booking', $1, $2::jsonb)`,
        [id, JSON.stringify({ status, actor: actor.email })]
      );
      return NextResponse.json({ ok: true, booking: res.rows[0] });
    }

    if (action === "update_sponsorship_status") {
      const id = typeof body?.id === "string" ? body.id.trim() : "";
      const status = typeof body?.status === "string" ? body.status.trim() : "";
      if (!UUID_PATTERN.test(id) || !SPONSORSHIP_STATUSES.has(status)) {
        return NextResponse.json({ error: "Valid sponsorship id and status are required." }, { status: 400 });
      }
      const res = await db.query(
        `UPDATE sponsorships SET status = $2 WHERE id = $1 RETURNING id, calf_name, status`,
        [id, status]
      );
      if (res.rowCount === 0) {
        return NextResponse.json({ error: "Sponsorship not found." }, { status: 404 });
      }
      await db.query(
        `INSERT INTO audit_logs (action, entity_type, entity_id, metadata)
         VALUES ('SPONSORSHIP_STATUS_UPDATED', 'sponsorship', $1, $2::jsonb)`,
        [id, JSON.stringify({ status, actor: actor.email })]
      );
      return NextResponse.json({ ok: true, sponsorship: res.rows[0] });
    }

    return NextResponse.json({ error: "Unsupported admin action." }, { status: 400 });
  } catch (error) {
    console.error("Admin record operation failed:", error);
    return NextResponse.json({ error: "The requested admin operation could not be completed." }, { status: 500 });
  }
}
