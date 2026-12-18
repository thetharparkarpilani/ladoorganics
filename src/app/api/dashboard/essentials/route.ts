import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getCustomerIdentity } from "@/lib/customer-auth";
import { enforceRateLimit } from "@/lib/rate-limit";

export const runtime = "nodejs";

export async function GET(req: NextRequest) {
  try {
    const customer = await getCustomerIdentity(req);
    if (!customer) {
      return NextResponse.json(
        { error: "Please sign in to view your Essentials Club enquiries." },
        { status: 401 }
      );
    }

    const result = await db.query(
      `SELECT id, product_interest, COALESCE(status, 'active') AS status, cadence_days, next_reminder_at, created_at
       FROM prelaunch_waitlist
       WHERE LOWER(email) = $1
         AND product_interest LIKE 'Repeat-delivery enquiry |%'
       ORDER BY created_at DESC
       LIMIT 100`,
      [customer.email]
    );

    return NextResponse.json(
      { enquiries: result.rows },
      { headers: { "Cache-Control": "private, no-store, max-age=0" } }
    );
  } catch (err) {
    console.error("Essentials Club history request failed:", err);
    return NextResponse.json(
      { error: "Your Essentials Club history is temporarily unavailable. Please try again later." },
      { status: 500 }
    );
  }
}

export async function PATCH(req: NextRequest) {
  const rateLimited = await enforceRateLimit(req, "essentials_patch", 30, 600);
  if (rateLimited) return rateLimited;
  try {
    const customer = await getCustomerIdentity(req);
    if (!customer) {
      return NextResponse.json({ error: "Please sign in first." }, { status: 401 });
    }

    const body = (await req.json().catch(() => null)) as
      | { id?: string; status?: string; cadenceDays?: number }
      | null;

    const id = typeof body?.id === "string" ? body.id.trim() : "";
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id)) {
      return NextResponse.json({ error: "Invalid plan ID." }, { status: 400 });
    }

    const nextStatus =
      body?.status === "paused" || body?.status === "skipped" || body?.status === "active"
        ? body.status
        : undefined;
    const nextCadence =
      typeof body?.cadenceDays === "number" && [15, 30, 45, 60].includes(body.cadenceDays)
        ? body.cadenceDays
        : undefined;

    if (!nextStatus && !nextCadence) {
      return NextResponse.json({ error: "Specify a valid plan status or cadence." }, { status: 400 });
    }

    const res = await db.query(
      `UPDATE prelaunch_waitlist
          SET status = COALESCE($3, status),
              cadence_days = COALESCE($4, cadence_days),
              next_reminder_at = CASE
                WHEN $3 = 'skipped' THEN COALESCE(next_reminder_at, NOW()) + make_interval(days => COALESCE($4, cadence_days, 30))
                WHEN $4 IS NOT NULL THEN NOW() + make_interval(days => $4)
                ELSE next_reminder_at
              END,
              updated_at = NOW()
        WHERE id = $1::uuid AND LOWER(email) = $2
        RETURNING id, product_interest, status, cadence_days, next_reminder_at, created_at`,
      [id, customer.email, nextStatus || null, nextCadence || null]
    );

    if (!res.rows[0]) {
      return NextResponse.json({ error: "Plan not found." }, { status: 404 });
    }

    return NextResponse.json(
      { ok: true, plan: res.rows[0] },
      { headers: { "Cache-Control": "private, no-store" } }
    );
  } catch (error) {
    console.error("Essentials Club plan update error:", error);
    return NextResponse.json({ error: "Unable to update Essentials Club plan." }, { status: 500 });
  }
}
