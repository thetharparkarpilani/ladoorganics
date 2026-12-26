import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getCustomerIdentity } from "@/lib/customer-auth";
import { enforceRateLimit } from "@/lib/rate-limit";

export const runtime = "nodejs";

/**
 * DPDP Act (India 2023) self-service account erasure.
 * Anonymizes personal PII across customer tables while preserving legally required
 * non-PII financial order totals for tax/accounting compliance.
 */
export async function POST(req: NextRequest) {
  const rateLimited = await enforceRateLimit(req, "privacy_delete", 3, 3600);
  if (rateLimited) return rateLimited;

  const customer = await getCustomerIdentity(req);
  if (!customer) {
    return NextResponse.json(
      { error: "Please sign in to request account erasure." },
      { status: 401, headers: { "Cache-Control": "no-store" } }
    );
  }

  let body: { confirm?: unknown } | null = null;
  try {
    body = (await req.json()) as { confirm?: unknown };
  } catch {
    return NextResponse.json({ error: "Invalid request payload." }, { status: 400 });
  }
  if (body?.confirm !== "DELETE") {
    return NextResponse.json(
      { error: 'Confirm erasure by sending { "confirm": "DELETE" }.' },
      { status: 400 }
    );
  }

  const client = await db.getClient();
  try {
    await client.query("BEGIN");
    await client.query(
      `UPDATE orders
          SET guest_name = 'Deleted Customer',
              guest_email = NULL,
              guest_phone = NULL,
              shipping_summary = 'Redacted per privacy erasure request'
        WHERE lower(COALESCE(guest_email, '')) = $1 OR user_id = $2::uuid`,
      [customer.email, customer.databaseUserId]
    );
    await client.query(
      `UPDATE bookings
          SET guest_name = 'Deleted Customer',
              guest_email = NULL,
              guest_phone = NULL,
              guest_notes = NULL
        WHERE lower(COALESCE(guest_email, '')) = $1 OR user_id = $2::uuid`,
      [customer.email, customer.databaseUserId]
    );
    await client.query(
      `UPDATE sponsorships
          SET sponsor_name = 'Deleted Supporter',
              sponsor_email = NULL,
              sponsor_phone = NULL
        WHERE lower(COALESCE(sponsor_email, '')) = $1 OR user_id = $2::uuid`,
      [customer.email, customer.databaseUserId]
    );
    await client.query(
      "UPDATE community_posts SET author_name = 'Former Member' WHERE user_id = $1::uuid",
      [customer.databaseUserId]
    ).catch(() => undefined);
    await client.query(
      "DELETE FROM customer_notifications WHERE user_id = $1::uuid",
      [customer.databaseUserId]
    ).catch(() => undefined);
    await client.query(
      `INSERT INTO audit_logs (action, entity_type, entity_id, metadata)
       VALUES ('USER_DATA_ERASURE_REQUESTED', 'customer', $1, $2::jsonb)`,
      [customer.databaseUserId, JSON.stringify({ scope: "self_service_anonymization" })]
    );
    await client.query("COMMIT");

    const secure = process.env.NODE_ENV === "production";
    const res = NextResponse.json(
      { ok: true, message: "Your personal details have been erased/anonymized." },
      { headers: { "Cache-Control": "no-store" } }
    );
    for (const cookie of ["lado_sb_access", "lado_sb_refresh", "lado_secure_session"]) {
      res.cookies.set(cookie, "", { httpOnly: true, secure, sameSite: "lax", path: "/", maxAge: 0 });
    }
    return res;
  } catch (error) {
    await client.query("ROLLBACK").catch(() => undefined);
    console.error("Privacy erasure failed:", error);
    return NextResponse.json(
      { error: "Unable to complete erasure right now. Email contact@ladoorganics.in for help." },
      { status: 503, headers: { "Cache-Control": "no-store" } }
    );
  } finally {
    client.release();
  }
}
