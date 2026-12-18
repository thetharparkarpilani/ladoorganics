import { NextRequest, NextResponse } from "next/server";
import Razorpay from "razorpay";
import { metric } from "@vercel/functions";
import { db } from "@/lib/db";
import { enforceRateLimit } from "@/lib/rate-limit";
import { getCustomerIdentity } from "@/lib/customer-auth";

export const runtime = "nodejs";

// Razorpay stays closed (`410`) unless ENABLE_RAZORPAY_CHECKOUT=true and valid keys are set.
export async function POST(req: NextRequest) {
  const keyId = process.env.RAZORPAY_KEY_ID?.trim();
  const keySecret = process.env.RAZORPAY_KEY_SECRET?.trim();
  const enabled = process.env.ENABLE_RAZORPAY_CHECKOUT === "true" && Boolean(keyId) && Boolean(keySecret);

  if (!enabled) {
    return NextResponse.json(
      { error: "Online card/UPI gateway checkout is not enabled. Please use Cash on Delivery or manually verified UPI at checkout." },
      { status: 410, headers: { "Cache-Control": "no-store" } }
    );
  }

  const rateLimited = await enforceRateLimit(req, "razorpay_create", 10, 600);
  if (rateLimited) return rateLimited;

  if (!process.env.DATABASE_URL) {
    return NextResponse.json({ error: "Payment service unavailable." }, { status: 503 });
  }

  let body: { orderId?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid payment order request." }, { status: 400 });
  }

  const orderId = typeof body.orderId === "string" ? body.orderId.trim() : "";
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(orderId)) {
    return NextResponse.json({ error: "Invalid order reference." }, { status: 400 });
  }

  const client = await db.getClient();
  try {
    await client.query("BEGIN");
    const orderRes = await client.query(
      `SELECT o.id, o.user_id, o.order_number, o.total_inr, o.status, o.payment_method,
              p.provider_order_id, p.provider_payment_id
         FROM orders o
         LEFT JOIN payments p ON p.order_id = o.id
        WHERE o.id = $1::uuid
        FOR UPDATE OF o`,
      [orderId]
    );
    const order = orderRes.rows[0] as
      | {
          id: string;
          user_id: string | null;
          order_number: string;
          total_inr: number;
          status: string;
          payment_method: string;
          provider_order_id: string | null;
          provider_payment_id: string | null;
        }
      | undefined;

    if (!order || order.payment_method !== "razorpay" || order.status !== "pending_confirmation" || order.provider_payment_id) {
      await client.query("ROLLBACK");
      return NextResponse.json({ error: "Order is not eligible for Razorpay gateway initiation." }, { status: 409 });
    }
    if (order.user_id) {
      const customer = await getCustomerIdentity(req).catch(() => null);
      if (!customer || customer.databaseUserId !== order.user_id) {
        await client.query("ROLLBACK");
        return NextResponse.json({ error: "Sign in to the account that placed this order to complete payment." }, { status: 403 });
      }
    }

    const amountPaise = Math.round(Number(order.total_inr) * 100);
    if (order.provider_order_id) {
      await client.query("COMMIT");
      return NextResponse.json(
        {
          keyId,
          razorpayOrderId: order.provider_order_id,
          amountPaise,
          currency: "INR",
          orderNumber: order.order_number,
        },
        { headers: { "Cache-Control": "no-store" } }
      );
    }

    const gateway = new Razorpay({ key_id: keyId!, key_secret: keySecret! });
    const rpOrder = await gateway.orders.create({
      amount: amountPaise,
      currency: "INR",
      receipt: order.order_number,
    });

    await client.query(
      `UPDATE payments
          SET provider = 'razorpay', provider_order_id = $2
        WHERE order_id = $1::uuid AND provider_order_id IS NULL`,
      [order.id, rpOrder.id]
    );
    await client.query(
      "UPDATE orders SET gateway_order_id = COALESCE(gateway_order_id, $2) WHERE id = $1::uuid",
      [order.id, rpOrder.id]
    );
    await client.query("COMMIT");

    metric("payments.razorpay_order", 1, { outcome: "created" });
    return NextResponse.json(
      {
        keyId,
        razorpayOrderId: rpOrder.id,
        amountPaise,
        currency: "INR",
        orderNumber: order.order_number,
      },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    await client.query("ROLLBACK").catch(() => undefined);
    metric("payments.razorpay_order", 1, { outcome: "error" });
    console.error("Razorpay create-order error:", error);
    return NextResponse.json({ error: "Unable to initiate online payment right now." }, { status: 502 });
  } finally {
    client.release();
  }
}
