import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getCustomerIdentity } from "@/lib/customer-auth";
import { enforceRateLimit } from "@/lib/rate-limit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const rateLimited = await enforceRateLimit(req, "concierge_orders", 30, 600);
  if (rateLimited) return rateLimited;

  try {
    const customer = await getCustomerIdentity(req);
    if (!customer) {
      return NextResponse.json(
        { error: "Please sign in with Google to view your orders.", signInRequired: true },
        { status: 401, headers: { "Cache-Control": "no-store" } }
      );
    }

    const result = await db.query(
      `SELECT o.order_number, o.status, o.payment_method, o.payment_status, o.total_inr, o.created_at,
              COALESCE((
                SELECT jsonb_agg(jsonb_build_object(
                  'item_title', oi.item_title,
                  'quantity', oi.quantity
                ) ORDER BY oi.id)
                FROM order_items oi WHERE oi.order_id = o.id
              ), '[]'::jsonb) AS items
         FROM orders o
        WHERE o.user_id = $1::uuid
        ORDER BY o.created_at DESC
        LIMIT 10`,
      [customer.databaseUserId]
    );

    const orders = result.rows.map((order: Record<string, unknown>) => ({
      orderNumber: typeof order.order_number === "string" ? order.order_number : "Order",
      status: typeof order.status === "string" ? order.status : "Status unavailable",
      paymentMethod: typeof order.payment_method === "string" ? order.payment_method : "Not listed",
      paymentStatus: typeof order.payment_status === "string" ? order.payment_status : "Not listed",
      totalInr: Number.isFinite(Number(order.total_inr)) ? Number(order.total_inr) : null,
      createdAt: order.created_at ? new Date(String(order.created_at)).toISOString() : null,
      items: (Array.isArray(order.items) ? order.items : []).slice(0, 12).map((item: Record<string, unknown>) => ({
        title: typeof item.item_title === "string" ? item.item_title : "Lado product",
        quantity: Number.isInteger(Number(item.quantity)) ? Number(item.quantity) : 1,
      })),
    }));

    return NextResponse.json({ orders }, { headers: { "Cache-Control": "private, no-store, max-age=0" } });
  } catch (error) {
    console.error("Lado AI order lookup error:", error);
    return NextResponse.json(
      { error: "We couldn't retrieve your orders just now. Please try again." },
      { status: 503, headers: { "Cache-Control": "no-store" } }
    );
  }
}
