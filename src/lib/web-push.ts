import * as webpush from "web-push";
import { db } from "@/lib/db";

let vapidConfigured = false;

const ALLOWED_PUSH_HOST_SUFFIXES = [
  "fcm.googleapis.com",
  "push.services.mozilla.com",
  "web.push.apple.com",
  "notify.windows.com",
  "android.googleapis.com",
];

export function isAllowedPushEndpoint(raw: string): boolean {
  try {
    const parsed = new URL(raw);
    if (parsed.protocol !== "https:" || parsed.port !== "" || parsed.username || parsed.password) return false;
    const host = parsed.hostname.toLowerCase();
    return ALLOWED_PUSH_HOST_SUFFIXES.some((suffix) => host === suffix || host.endsWith(`.${suffix}`));
  } catch {
    return false;
  }
}

function ensureVapidConfigured(): boolean {
  if (vapidConfigured) return true;
  const publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY?.trim();
  const privateKey = process.env.VAPID_PRIVATE_KEY?.trim();
  if (!publicKey || !privateKey) return false;

  const subjectUrl = process.env.NEXT_PUBLIC_SITE_URL?.trim() || "https://ladoorganics.in";
  const subject = subjectUrl.startsWith("mailto:") ? subjectUrl : "mailto:contact@ladoorganics.in";

  try {
    webpush.setVapidDetails(subject, publicKey, privateKey);
    vapidConfigured = true;
    return true;
  } catch (error) {
    console.error("Failed to configure Web Push VAPID details:", error);
    return false;
  }
}

export async function sendCustomerWebPush(
  userId: string,
  payload: { title: string; body: string; url?: string }
): Promise<number> {
  if (!userId || !process.env.DATABASE_URL || !ensureVapidConfigured()) {
    return 0;
  }

  try {
    const subs = await db.query(
      `SELECT id, endpoint, p256dh, auth_secret
         FROM push_subscriptions
        WHERE user_id = $1::uuid`,
      [userId]
    );
    if (!subs.rows.length) return 0;

    let sent = 0;
    const message = JSON.stringify({
      title: payload.title,
      body: payload.body,
      url: payload.url && payload.url.startsWith("/") ? payload.url : "/dashboard",
    });

    await Promise.all(
      subs.rows.map(async (row: { id: string; endpoint: string; p256dh: string; auth_secret: string }) => {
        if (!isAllowedPushEndpoint(row.endpoint)) {
          await db.query("DELETE FROM push_subscriptions WHERE id = $1::uuid", [row.id]).catch(() => undefined);
          return;
        }
        try {
          await webpush.sendNotification(
            {
              endpoint: row.endpoint,
              keys: { p256dh: row.p256dh, auth: row.auth_secret },
            },
            message,
            { TTL: 86400 }
          );
          sent += 1;
          await db
            .query("UPDATE push_subscriptions SET last_used_at = NOW() WHERE id = $1::uuid", [row.id])
            .catch(() => undefined);
        } catch (err: unknown) {
          const statusCode =
            typeof err === "object" && err !== null && "statusCode" in err
              ? Number((err as { statusCode?: number }).statusCode)
              : 0;
          if (statusCode === 404 || statusCode === 410) {
            await db.query("DELETE FROM push_subscriptions WHERE id = $1::uuid", [row.id]).catch(() => undefined);
          }
        }
      })
    );

    return sent;
  } catch (error) {
    console.error("Customer Web Push dispatch error:", error);
    return 0;
  }
}
