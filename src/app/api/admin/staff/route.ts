import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getAdminActor, isConfiguredOwnerEmail } from "@/lib/admin-auth";
import { enforceRateLimit } from "@/lib/rate-limit";

export const runtime = "nodejs";

export async function GET(req: NextRequest) {
  const rateLimited = await enforceRateLimit(req, "admin_staff_read", 60, 600);
  if (rateLimited) return rateLimited;
  const actor = await getAdminActor(req, "staff");
  if (!actor) {
    return NextResponse.json({ error: "Only the account owner or manager can manage staff." }, { status: 403 });
  }
  try {
    const r = await db.query(
      "SELECT id, email, role, is_active, created_at, updated_at FROM staff_accounts ORDER BY created_at DESC"
    );
    return NextResponse.json({ staff: r.rows }, { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    console.error("Staff list failed:", e);
    return NextResponse.json({ error: "Run database migration 017 before managing staff." }, { status: 503 });
  }
}

export async function POST(req: NextRequest) {
  const rateLimited = await enforceRateLimit(req, "admin_staff", 30, 600);
  if (rateLimited) return rateLimited;
  const actor = await getAdminActor(req, "staff");
  if (!actor) {
    return NextResponse.json({ error: "Only the account owner or manager can manage staff." }, { status: 403 });
  }
  const body = await req.json().catch(() => null);
  const email = typeof body?.email === "string" ? body.email.trim().toLowerCase().slice(0, 254) : "";
  const role = typeof body?.role === "string" ? body.role : "";
  const active = body?.isActive !== false;
  const roles = new Set(["manager", "orders", "inventory", "support", "content", "communications", "viewer"]);
  if (!email || email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !roles.has(role)) {
    return NextResponse.json({ error: "Enter a valid email and staff role." }, { status: 400 });
  }
  if (isConfiguredOwnerEmail(email)) {
    return NextResponse.json({ error: "Configured owner access cannot be modified or disabled via Staff Access." }, { status: 403 });
  }
  if (!active && actor.email !== "owner" && actor.email.toLowerCase() === email) {
    return NextResponse.json({ error: "You cannot disable your own staff access." }, { status: 409 });
  }
  try {
    if (actor.role !== "owner") {
      if (role === "manager") {
        return NextResponse.json({ error: "Only the account owner can grant manager access." }, { status: 403 });
      }
      const existing = await db.query("SELECT role FROM staff_accounts WHERE lower(email) = $1", [email]);
      if (existing.rows[0]?.role === "manager") {
        return NextResponse.json({ error: "Only the account owner can modify or disable manager accounts." }, { status: 403 });
      }
    }
    const r = await db.query(
      `INSERT INTO staff_accounts(email, role, is_active)
       VALUES($1, $2, $3)
       ON CONFLICT(email) DO UPDATE SET role = EXCLUDED.role, is_active = EXCLUDED.is_active, updated_at = NOW()
       RETURNING id, email, role, is_active`,
      [email, role, active]
    );
    await db.query(
      "INSERT INTO audit_logs(action, entity_type, entity_id, metadata) VALUES('STAFF_ACCESS_UPDATED', 'staff_account', $1, $2::jsonb)",
      [r.rows[0].id, JSON.stringify({ email, role, isActive: active, updatedBy: actor.email })]
    );
    return NextResponse.json({ ok: true, staff: r.rows[0] }, { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    console.error("Staff update failed:", e);
    return NextResponse.json({ error: "Unable to save staff access." }, { status: 503 });
  }
}
