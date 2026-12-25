import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getCustomerIdentity } from "@/lib/customer-auth";
import { enforceRateLimit } from "@/lib/rate-limit";
import { isMissingCommunitySchemaError, isValidUuid } from "@/lib/community-server";
import { isAllowedPushEndpoint } from "@/lib/web-push";

export const runtime = "nodejs";

export async function GET(req: NextRequest) {
  const customer = await getCustomerIdentity(req);
  if (!customer) {
    return NextResponse.json({ error: "Please sign in to view notifications." }, { status: 401 });
  }

  try {
    const [itemsResult, countResult] = await Promise.all([
      db.query(
        `SELECT id, kind, title, body, action_url, is_read, created_at
           FROM customer_notifications
          WHERE user_id = $1::uuid
          ORDER BY created_at DESC
          LIMIT 20`,
        [customer.databaseUserId]
      ),
      db.query(
        `SELECT COUNT(*)::int AS unread_count
           FROM customer_notifications
          WHERE user_id = $1::uuid AND is_read = FALSE`,
        [customer.databaseUserId]
      ),
    ]);

    return NextResponse.json(
      {
        unreadCount: Number(countResult.rows[0]?.unread_count || 0),
        notifications: itemsResult.rows,
        pushPublicKey: process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY?.trim() || null,
      },
      { headers: { "Cache-Control": "private, no-store" } }
    );
  } catch (error) {
    if (isMissingCommunitySchemaError(error)) {
      return NextResponse.json(
        { unreadCount: 0, notifications: [], migrationPending: true },
        { headers: { "Cache-Control": "private, no-store" } }
      );
    }
    console.error("Customer notifications fetch failed:", error);
    return NextResponse.json({ error: "Unable to load notifications." }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  const customer = await getCustomerIdentity(req);
  if (!customer) {
    return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  }

  const limited = await enforceRateLimit(req, "customer_notifications", 40, 600);
  if (limited) return limited;

  let body: Record<string, unknown>;
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Invalid request payload." }, { status: 400 });
  }

  const action = typeof body.action === "string" ? body.action : "";

  try {
    if (action === "mark_all_read") {
      await db.query(
        "UPDATE customer_notifications SET is_read = TRUE WHERE user_id = $1::uuid AND is_read = FALSE",
        [customer.databaseUserId]
      );
      return NextResponse.json({ ok: true });
    }

    if (action === "mark_read") {
      const id = typeof body.id === "string" ? body.id.trim() : "";
      if (!isValidUuid(id)) {
        return NextResponse.json({ error: "Invalid notification identifier." }, { status: 400 });
      }
      await db.query(
        "UPDATE customer_notifications SET is_read = TRUE WHERE id = $1::uuid AND user_id = $2::uuid",
        [id, customer.databaseUserId]
      );
      return NextResponse.json({ ok: true });
    }

    if (action === "subscribe_push") {
      const sub = body.subscription as { endpoint?: unknown; keys?: { p256dh?: unknown; auth?: unknown } } | undefined;
      const endpoint = typeof sub?.endpoint === "string" ? sub.endpoint.trim() : "";
      const p256dh = typeof sub?.keys?.p256dh === "string" ? sub.keys.p256dh.trim() : "";
      const authSecret = typeof sub?.keys?.auth === "string" ? sub.keys.auth.trim() : "";
      if (!isAllowedPushEndpoint(endpoint) || endpoint.length > 2048 || !p256dh || p256dh.length > 512 || !authSecret || authSecret.length > 256) {
        return NextResponse.json({ error: "Valid push subscription endpoint and keys are required." }, { status: 400 });
      }
      const userAgent = (req.headers.get("user-agent") || "").slice(0, 240);
      await db.query(
        `INSERT INTO push_subscriptions (user_id, endpoint, p256dh, auth_secret, user_agent, last_used_at)
         VALUES ($1::uuid, $2, $3, $4, $5, NOW())
         ON CONFLICT (endpoint) DO UPDATE
           SET user_id = EXCLUDED.user_id,
               p256dh = EXCLUDED.p256dh,
               auth_secret = EXCLUDED.auth_secret,
               last_used_at = NOW()`,
        [customer.databaseUserId, endpoint, p256dh, authSecret, userAgent]
      );
      return NextResponse.json({ ok: true, subscribed: true });
    }

    return NextResponse.json({ error: "Unsupported notification action." }, { status: 400 });
  } catch (error) {
    if (isMissingCommunitySchemaError(error)) {
      return NextResponse.json({ error: "Notification tables are not ready yet." }, { status: 503 });
    }
    console.error("Notification action failed:", error);
    return NextResponse.json({ error: "Could not save notification update." }, { status: 500 });
  }
}
