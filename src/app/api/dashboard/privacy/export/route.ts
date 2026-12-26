import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getCustomerIdentity } from "@/lib/customer-auth";
import { enforceRateLimit } from "@/lib/rate-limit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** DPDP Act (India 2023) self-service export of the authenticated customer's own data. */
export async function GET(req: NextRequest) {
  const rateLimited = await enforceRateLimit(req, "privacy_export", 5, 3600);
  if (rateLimited) return rateLimited;

  const customer = await getCustomerIdentity(req);
  if (!customer) {
    return NextResponse.json(
      { error: "Please sign in to export your account data." },
      { status: 401, headers: { "Cache-Control": "no-store" } }
    );
  }

  try {
    const [orders, bookings, sponsorships, posts] = await Promise.all([
      db.query(
        `SELECT order_number, status, payment_method, payment_status, subtotal_inr, total_inr, shipping_summary, created_at
           FROM orders
          WHERE lower(COALESCE(guest_email, '')) = $1 OR user_id = $2::uuid
          ORDER BY created_at DESC
          LIMIT 200`,
        [customer.email, customer.databaseUserId]
      ),
      db.query(
        `SELECT stay_slug, check_in, check_out, guests_count, total_amount_inr, status, created_at
           FROM bookings
          WHERE lower(COALESCE(guest_email, '')) = $1 OR user_id = $2::uuid
          ORDER BY created_at DESC
          LIMIT 100`,
        [customer.email, customer.databaseUserId]
      ),
      db.query(
        `SELECT calf_name, plan_type, amount_inr, status, created_at
           FROM sponsorships
          WHERE lower(COALESCE(sponsor_email, '')) = $1 OR user_id = $2::uuid
          ORDER BY created_at DESC
          LIMIT 100`,
        [customer.email, customer.databaseUserId]
      ),
      db.query(
        `SELECT content, status, created_at
           FROM community_posts
          WHERE user_id = $1::uuid
          ORDER BY created_at DESC
          LIMIT 200`,
        [customer.databaseUserId]
      ).catch(() => ({ rows: [] })),
    ]);

    const payload = {
      exportedAt: new Date().toISOString(),
      controller: "Lado Organics (Pilani, Jhunjhunu, Rajasthan, India)",
      profile: {
        name: customer.fullName,
        email: customer.email,
      },
      orders: orders.rows,
      bookings: bookings.rows,
      sponsorships: sponsorships.rows,
      communityPosts: posts.rows,
    };

    return new NextResponse(JSON.stringify(payload, null, 2), {
      status: 200,
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Content-Disposition": 'attachment; filename="lado-organics-my-data.json"',
        "Cache-Control": "private, no-store, max-age=0",
      },
    });
  } catch (error) {
    console.error("Privacy export failed:", error);
    return NextResponse.json(
      { error: "Unable to export your data right now." },
      { status: 503, headers: { "Cache-Control": "no-store" } }
    );
  }
}
