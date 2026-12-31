import { NextRequest, NextResponse } from "next/server";
import type { PoolClient } from "pg";
import { db } from "@/lib/db";
import { getCustomerIdentity } from "@/lib/customer-auth";
import { enforceRateLimit } from "@/lib/rate-limit";

export const runtime = "nodejs";

async function runOptionalStep(client: PoolClient, savepoint: string, sql: string, params: unknown[]) {
  await client.query(`SAVEPOINT ${savepoint}`);
  try {
    await client.query(sql, params);
    await client.query(`RELEASE SAVEPOINT ${savepoint}`);
  } catch (err) {
    await client.query(`ROLLBACK TO SAVEPOINT ${savepoint}`);
    await client.query(`RELEASE SAVEPOINT ${savepoint}`);
    const code = typeof err === "object" && err && "code" in err ? String((err as { code?: unknown }).code) : "";
    if (code !== "42P01" && code !== "42703") {
      throw err;
    }
  }
}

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

  const redactedEmail = `deleted-${customer.databaseUserId}@privacy.ladoorganics.invalid`;
  const client = await db.getClient();
  try {
    await client.query("BEGIN");
    await client.query(
      `UPDATE orders
          SET guest_name = 'Deleted Customer',
              guest_email = NULL,
              guest_phone = NULL,
              shipping_address = 'Redacted per privacy erasure request',
              shipping_summary = 'Redacted per privacy erasure request',
              gift_note = NULL
        WHERE lower(COALESCE(guest_email, '')) = $1 OR user_id = $2::uuid`,
      [customer.email, customer.databaseUserId]
    );
    await client.query(
      `UPDATE bookings
          SET guest_name = 'Deleted Customer',
              guest_email = $3,
              guest_phone = 'redacted',
              guest_notes = NULL
        WHERE lower(COALESCE(guest_email, '')) = $1 OR user_id = $2::uuid`,
      [customer.email, customer.databaseUserId, redactedEmail]
    );
    await client.query(
      `UPDATE sponsorships
          SET sponsor_name = 'Deleted Supporter',
              sponsor_email = $3,
              sponsor_phone = NULL
        WHERE lower(COALESCE(sponsor_email, '')) = $1 OR user_id = $2::uuid`,
      [customer.email, customer.databaseUserId, redactedEmail]
    );
    await client.query(
      `UPDATE customer_profiles
          SET display_name = 'Deleted Customer',
              email = $3,
              phone = NULL,
              address_line1 = NULL,
              address_line2 = NULL,
              city = NULL,
              state = NULL,
              postal_code = NULL,
              updated_at = NOW()
        WHERE auth_user_id = $2::uuid OR lower(COALESCE(email, '')) = $1`,
      [customer.email, customer.authUserId, redactedEmail]
    );
    await client.query(
      `UPDATE users
          SET full_name = 'Deleted Customer',
              email = $2,
              phone = NULL
        WHERE id = $1::uuid AND role = 'customer'`,
      [customer.databaseUserId, redactedEmail]
    );
    await client.query(
      `UPDATE support_tickets
          SET customer_name = 'Deleted Customer',
              customer_email = $3,
              customer_phone = NULL,
              message = 'Redacted per privacy erasure request',
              admin_notes = NULL,
              updated_at = NOW()
        WHERE lower(COALESCE(customer_email, '')) = $1 OR customer_user_id = $2::uuid`,
      [customer.email, customer.databaseUserId, redactedEmail]
    );
    await runOptionalStep(
      client,
      "sp_push_subs",
      "DELETE FROM push_subscriptions WHERE user_id = $1::uuid",
      [customer.databaseUserId]
    );
    await runOptionalStep(
      client,
      "sp_community_posts",
      "UPDATE community_posts SET author_name = 'Former Member' WHERE user_id = $1::uuid",
      [customer.databaseUserId]
    );
    await runOptionalStep(
      client,
      "sp_community_comments",
      "UPDATE community_post_comments SET author_name = 'Former Member' WHERE user_id = $1::uuid",
      [customer.databaseUserId]
    );
    await runOptionalStep(
      client,
      "sp_notifications",
      "DELETE FROM customer_notifications WHERE user_id = $1::uuid",
      [customer.databaseUserId]
    );
    await runOptionalStep(
      client,
      "sp_waitlist",
      "DELETE FROM prelaunch_waitlist WHERE lower(email) = $1",
      [customer.email]
    );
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
