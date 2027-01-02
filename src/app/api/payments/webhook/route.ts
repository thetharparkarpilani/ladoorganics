import { NextRequest, NextResponse } from "next/server";
import { waitUntil } from "@vercel/functions";
import { triggerAutomationEvent } from "@/lib/admin-automation";
import { db } from "@/lib/db";
import { verifyRazorpayWebhookSignature } from "@/lib/razorpay-webhook-signature";
import { enqueueOrderNotifications } from "@/lib/notification-outbox";
import { sendCustomerWebPush } from "@/lib/web-push";

export const runtime = "nodejs";

export async function POST(req: NextRequest) {
  try {
    const body = await req.text();
    const signature = req.headers.get("x-razorpay-signature");
    const secret = process.env.RAZORPAY_WEBHOOK_SECRET;
    if (!secret || !signature) return NextResponse.json({ error: "Invalid webhook configuration" }, { status: 400 });

    if (!verifyRazorpayWebhookSignature(body, signature, secret)) {
      return NextResponse.json({ error: "Invalid signature" }, { status: 401 });
    }

    const event = JSON.parse(body);
    const payment = event?.payload?.payment?.entity;
    const gatewayOrderId = payment?.order_id;
    const paymentId = payment?.id;

    if (event.event === "payment.captured" && gatewayOrderId && paymentId) {
      let foundOrderId: string | null = null;
      const client = await db.getClient();
      try {
        await client.query("BEGIN");
        const found = await client.query(
          "SELECT p.id AS payment_row_id, p.order_id, p.amount_inr, o.order_number, o.status AS order_status, o.payment_status AS order_payment_status, o.user_id, o.guest_name, o.guest_email, o.guest_phone FROM payments p JOIN orders o ON o.id = p.order_id WHERE p.provider = 'razorpay' AND p.provider_order_id = $1 FOR UPDATE OF p, o",
          [gatewayOrderId]
        );
        if (!found.rows[0]) {
          console.error("Razorpay webhook: captured payment has no matching order", { gatewayOrderId, paymentId });
        } else if (payment.currency !== "INR" || (payment.status && payment.status !== "captured")) {
          console.error("Razorpay webhook: unexpected payment currency or status", { gatewayOrderId, paymentId, currency: payment.currency, status: payment.status });
          await client.query(
            "INSERT INTO audit_logs (action, entity_type, entity_id, metadata) VALUES ('PAYMENT_CURRENCY_MISMATCH', 'order', $1, $2::jsonb)",
            [found.rows[0].order_id, JSON.stringify({ gatewayOrderId, paymentId, currency: String(payment.currency || ""), status: String(payment.status || "") })]
          );
        } else if (Number(payment.amount) !== Math.round(Number(found.rows[0].amount_inr) * 100)) {
          // Money was captured but the amount differs from the order. Do not mark it paid,
          // and leave an audit trail so staff can reconcile or refund manually.
          console.error("Razorpay webhook: captured amount mismatch", { gatewayOrderId, paymentId });
          await client.query(
            "INSERT INTO audit_logs (action, entity_type, entity_id, metadata) VALUES ('PAYMENT_AMOUNT_MISMATCH', 'order', $1, $2::jsonb)",
            [found.rows[0].order_id, JSON.stringify({ gatewayOrderId, paymentId, capturedPaise: Number(payment.amount), expectedInr: Number(found.rows[0].amount_inr) })]
          );
        } else {
          const paymentUpdate = await client.query(
            "UPDATE payments SET provider_payment_id = $1, status = 'captured', verified_at = NOW(), event_type = $2 WHERE id = $3 AND (provider_payment_id IS NULL OR provider_payment_id = $1) RETURNING id",
            [paymentId, event.event, found.rows[0].payment_row_id]
          );
          if (paymentUpdate.rows[0]) {
            const orderUpdate = await client.query(
              "UPDATE orders SET status = 'paid', payment_status = 'paid', gateway_payment_id = COALESCE(gateway_payment_id, $2) WHERE id = $1 AND status IN ('pending_confirmation', 'paid') AND payment_status NOT IN ('paid', 'partially_refunded', 'refunded') RETURNING id",
              [found.rows[0].order_id, paymentId]
            );
            if (orderUpdate.rows[0]) {
              foundOrderId = String(found.rows[0].order_id);
              if (found.rows[0].guest_email) {
                await enqueueOrderNotifications(client, {
                  orderId: foundOrderId,
                  orderNumber: String(found.rows[0].order_number),
                  customerName: String(found.rows[0].guest_name || "Customer"),
                  customerEmail: String(found.rows[0].guest_email),
                  customerPhone: String(found.rows[0].guest_phone || ""),
                  totalInr: Number(payment.amount) / 100,
                  paymentMethod: "Online Gateway (Razorpay)",
                  paymentStatus: "paid",
                });
              }
            } else if (String(found.rows[0].order_payment_status) !== "paid") {
              // Payment arrived for an order that is no longer payable (e.g. cancelled).
              console.error("Razorpay webhook: payment captured for a non-payable order", { gatewayOrderId, paymentId });
              await client.query(
                "INSERT INTO audit_logs (action, entity_type, entity_id, metadata) VALUES ('PAYMENT_CAPTURED_ORDER_NOT_PAYABLE', 'order', $1, $2::jsonb)",
                [found.rows[0].order_id, JSON.stringify({ gatewayOrderId, paymentId })]
              );
            }
          }
        }
        await client.query("COMMIT");
        if (event.event === "payment.captured" && foundOrderId) {
          if (found.rows[0]?.user_id) {
            waitUntil(sendCustomerWebPush(String(found.rows[0].user_id), {
              title: `Payment confirmed for #${String(found.rows[0].order_number)}`,
              body: `Thank you! Your Razorpay payment (₹${(Number(payment.amount) / 100).toLocaleString("en-IN")}) is verified.`,
              url: "/dashboard/orders",
            }));
          }
          waitUntil(triggerAutomationEvent("order_paid", String(paymentId), "system:razorpay-webhook", { orderId: foundOrderId, gatewayOrderId }).catch((error) => console.error("Paid-order webhook automation failed:", error)));
        }
      } catch (err) {
        await client.query("ROLLBACK").catch(() => undefined);
        throw err;
      } finally { client.release(); }
    } else if (event.event === "payment.failed" && gatewayOrderId) {
      await db.query(
        "UPDATE payments SET status = 'failed', event_type = $1 WHERE provider = 'razorpay' AND provider_order_id = $2 AND status = 'created'",
        [event.event, gatewayOrderId]
      );
      await db.query(
        "UPDATE orders SET payment_status = 'failed' WHERE id IN (SELECT order_id FROM payments WHERE provider = 'razorpay' AND provider_order_id = $1) AND payment_status NOT IN ('paid', 'partially_refunded', 'refunded')",
        [gatewayOrderId]
      );
    }
    return NextResponse.json({ status: "ok" });
  } catch (err) {
    console.error("Razorpay webhook processing failed:", err);
    return NextResponse.json({ error: "Webhook failed" }, { status: 500 });
  }
}
