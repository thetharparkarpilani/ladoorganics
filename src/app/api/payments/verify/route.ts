import { NextRequest, NextResponse } from "next/server";
import { waitUntil } from "@vercel/functions";
import { triggerAutomationEvent } from "@/lib/admin-automation";
import crypto from "crypto";
import Razorpay from "razorpay";
import { db } from "@/lib/db";
import { enforceRateLimit } from "@/lib/rate-limit";
import { enqueueOrderNotifications } from "@/lib/notification-outbox";
import { sendCustomerWebPush } from "@/lib/web-push";

export const runtime = "nodejs";

export async function POST(req: NextRequest) {
  const keyId = process.env.RAZORPAY_KEY_ID?.trim();
  const secret = process.env.RAZORPAY_KEY_SECRET?.trim();
  const enabled = process.env.ENABLE_RAZORPAY_CHECKOUT === "true" && Boolean(keyId) && Boolean(secret);
  if (!enabled) {
    return NextResponse.json(
      { error: "Online card/UPI gateway checkout is not enabled." },
      { status: 410, headers: { "Cache-Control": "no-store" } }
    );
  }

  const rateLimited = await enforceRateLimit(req, "razorpay_verify", 15, 600);
  if (rateLimited) return rateLimited;

  if (!process.env.DATABASE_URL) {
    return NextResponse.json({ error: "Payment verification is not configured." }, { status: 503 });
  }

  let body: { razorpay_order_id?: string; razorpay_payment_id?: string; razorpay_signature?: string };
  try { body = await req.json(); } catch { return NextResponse.json({ error: "Invalid payment confirmation." }, { status: 400 }); }
  const orderId = body.razorpay_order_id || "", paymentId = body.razorpay_payment_id || "", signature = body.razorpay_signature || "";
  if (!orderId || !paymentId || !signature || orderId.length > 100 || paymentId.length > 100 || !/^[0-9a-f]{64}$/i.test(signature)) {
    return NextResponse.json({ error: "Payment confirmation is incomplete." }, { status: 400 });
  }

  const expected = crypto.createHmac("sha256", secret!).update(orderId + "|" + paymentId).digest();
  const supplied = Buffer.from(signature, "hex");
  if (supplied.length !== expected.length || !crypto.timingSafeEqual(supplied, expected)) {
    return NextResponse.json({ error: "Payment signature could not be verified." }, { status: 400 });
  }

  try {
    const gateway = new Razorpay({ key_id: keyId!, key_secret: secret! });
    const payment = await gateway.payments.fetch(paymentId);
    if (payment.order_id !== orderId || payment.status !== "captured" || payment.currency !== "INR") {
      return NextResponse.json({ error: "Payment has not been captured yet. Please wait or contact support." }, { status: 409 });
    }

    const client = await db.getClient();
    try {
      await client.query("BEGIN");
      const found = await client.query(
        "SELECT p.id AS payment_row_id, p.order_id, p.amount_inr, o.order_number, o.status AS order_status, o.user_id, o.guest_name, o.guest_email, o.guest_phone FROM payments p JOIN orders o ON o.id = p.order_id WHERE p.provider = 'razorpay' AND p.provider_order_id = $1 FOR UPDATE OF p, o",
        [orderId]
      );
      if (!found.rows[0]) {
        await client.query("ROLLBACK");
        return NextResponse.json({ error: "We could not find this order. Please contact support with your payment ID." }, { status: 404 });
      }
      if (!["pending_confirmation", "paid"].includes(String(found.rows[0].order_status))) {
        await client.query("ROLLBACK");
        return NextResponse.json({ error: "This order is no longer awaiting payment. Please contact support before retrying." }, { status: 409 });
      }
      if (Number(payment.amount) !== Math.round(Number(found.rows[0].amount_inr) * 100)) {
        await client.query("ROLLBACK");
        return NextResponse.json({ error: "The captured amount does not match your order." }, { status: 409 });
      }

      const paymentUpdate = await client.query(
        "UPDATE payments SET provider_payment_id = $1, status = 'captured', verified_at = NOW(), event_type = 'payment.captured' WHERE id = $2 AND (provider_payment_id IS NULL OR provider_payment_id = $1) RETURNING id",
        [paymentId, found.rows[0].payment_row_id]
      );
      if (!paymentUpdate.rows[0]) {
        await client.query("ROLLBACK");
        return NextResponse.json({ error: "This order is already linked to a different payment. Please contact support." }, { status: 409 });
      }

      const orderUpdate = await client.query(
        "UPDATE orders SET status = 'paid', payment_status = 'paid', gateway_payment_id = COALESCE(gateway_payment_id, $2) WHERE id = $1 AND status IN ('pending_confirmation', 'paid') AND payment_status NOT IN ('paid', 'partially_refunded', 'refunded') RETURNING id",
        [found.rows[0].order_id, paymentId]
      );
      const transitioned = Boolean(orderUpdate.rows[0]);
      if (transitioned && found.rows[0].guest_email) {
        await enqueueOrderNotifications(client, {
          orderId: String(found.rows[0].order_id),
          orderNumber: String(found.rows[0].order_number),
          customerName: String(found.rows[0].guest_name || "Customer"),
          customerEmail: String(found.rows[0].guest_email),
          customerPhone: String(found.rows[0].guest_phone || ""),
          totalInr: Number(payment.amount) / 100,
          paymentMethod: "Online Gateway (Razorpay)",
          paymentStatus: "paid",
        });
      }
      await client.query("COMMIT");
      if (transitioned && found.rows[0].user_id) {
        waitUntil(sendCustomerWebPush(String(found.rows[0].user_id), {
          title: `Payment confirmed for #${String(found.rows[0].order_number)}`,
          body: `Thank you! Your Razorpay payment (₹${(Number(payment.amount) / 100).toLocaleString("en-IN")}) is verified.`,
          url: "/dashboard/orders",
        }));
      }
      if (transitioned) {
        waitUntil(triggerAutomationEvent("order_paid", String(paymentId), "system:payment-verification", { orderId: found.rows[0].order_id, orderNumber: found.rows[0].order_number, amountInr: Number(payment.amount) / 100 }).catch((error) => console.error("Paid-order automation failed:", error)));
      }
      return NextResponse.json({ verified: true, orderNumber: found.rows[0].order_number });
    } catch (err) {
      await client.query("ROLLBACK").catch(() => undefined);
      throw err;
    } finally { client.release(); }
  } catch (err) {
    console.error("Razorpay payment verification failed:", err);
    return NextResponse.json({ error: "We could not verify the payment right now. Please contact support before trying to pay again." }, { status: 502 });
  }
}
