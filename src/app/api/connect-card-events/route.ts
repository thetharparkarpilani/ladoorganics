import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { enforceRateLimit } from "@/lib/rate-limit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const EVENT_NAMES = new Set(["share_intent_open", "social_profile_open", "whatsapp_contact_open", "email_contact_open", "farm_location_open", "farm_tour_open", "contact_page_open", "product_share_open"]);
const PLATFORMS = new Set(["whatsapp", "facebook", "telegram", "x", "threads", "pinterest", "instagram", "youtube", "email", "native", "copy_link", "map", "3d_farm", "contact", "product"]);

export async function POST(req: NextRequest) {
  const limited = await enforceRateLimit(req, "connect_card_events", 45, 60);
  if (limited) return limited;
  if (Number(req.headers.get("content-length") || 0) > 1024) return NextResponse.json({ error: "Event payload is too large." }, { status: 413 });

  let rawBody: string;
  try { rawBody = await req.text(); } catch { return NextResponse.json({ error: "Invalid event payload." }, { status: 400 }); }
  if (new TextEncoder().encode(rawBody).byteLength > 1024) return NextResponse.json({ error: "Event payload is too large." }, { status: 413 });
  let body: unknown;
  try { body = JSON.parse(rawBody); } catch { return NextResponse.json({ error: "Invalid event payload." }, { status: 400 }); }
  if (!body || typeof body !== "object" || Array.isArray(body)) return NextResponse.json({ error: "Invalid event payload." }, { status: 400 });

  const payload = body as Record<string, unknown>;
  const eventName = typeof payload.eventName === "string" ? payload.eventName : "";
  const platform = payload.platform === undefined || payload.platform === null ? null : typeof payload.platform === "string" ? payload.platform : "";
  const rawSlug = payload.productSlug === undefined || payload.productSlug === null ? null : typeof payload.productSlug === "string" ? payload.productSlug : "";
  const productSlug = rawSlug && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(rawSlug) ? rawSlug.slice(0, 120) : null;
  if (!EVENT_NAMES.has(eventName) || (platform !== null && !PLATFORMS.has(platform))) return NextResponse.json({ error: "Unsupported event." }, { status: 400 });
  if (rawSlug && !productSlug) return NextResponse.json({ error: "Invalid product reference." }, { status: 400 });
  if (eventName === "product_share_open" && !productSlug) return NextResponse.json({ error: "Product share events require a valid product slug." }, { status: 400 });

  try {
    const inserted = await db.query(
      "INSERT INTO public.connect_card_events (event_name, platform, product_slug) VALUES ($1, $2, $3) RETURNING id",
      [eventName, platform, productSlug]
    );
    const insertedId = Number(inserted.rows[0]?.id || 0);
    if (insertedId > 0 && insertedId % 100 === 0) {
      await db.query("DELETE FROM public.connect_card_events WHERE created_at < NOW() - INTERVAL '90 days'").catch((cleanupError) => {
        console.warn("Connect Card analytics retention cleanup was deferred:", cleanupError);
      });
    }
    return NextResponse.json({ accepted: true }, { status: 202, headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("Connect Card event could not be recorded:", error);
    return NextResponse.json({ error: "Analytics is temporarily unavailable." }, { status: 503 });
  }
}
