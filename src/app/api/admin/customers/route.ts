import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getAdminActor } from "@/lib/admin-auth";
import { enforceRateLimit } from "@/lib/rate-limit";

export const runtime = "nodejs";



export async function GET(req: NextRequest) {
  const limited = await enforceRateLimit(req, "admin_customers_read", 60, 300);
  if (limited) return limited;
  if (!(await getAdminActor(req, "operations"))) return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  const page = Math.max(1, Number.parseInt(req.nextUrl.searchParams.get("page") || "1", 10) || 1);
  const pageSize = Math.max(5, Math.min(50, Number.parseInt(req.nextUrl.searchParams.get("pageSize") || "25", 10) || 25));
  const search = (req.nextUrl.searchParams.get("search") || "").trim().slice(0, 120);
  const escapedSearch = search.replace(/[\\%_]/g, "\\$&");
  const values: (string | number)[] = [];
  const where = search ? "WHERE u.role = 'customer' AND (u.email ILIKE $1 ESCAPE '\\' OR u.full_name ILIKE $1 ESCAPE '\\' OR u.id::text ILIKE $1 ESCAPE '\\')" : "WHERE u.role = 'customer'";
  if (search) values.push(`%${escapedSearch}%`);
  try {
    const count = await db.query(`SELECT COUNT(*)::int AS total FROM users u ${where}`, values);
    const rows = await db.query(
      `SELECT u.id, u.full_name, u.email, u.role,
        COALESCE(agg.order_count, 0)::int AS order_count,
        COALESCE(agg.order_value_inr, 0)::bigint AS order_value_inr,
        agg.last_order_at
       FROM users u
       LEFT JOIN (
         SELECT o.user_id,
           COUNT(*)::int AS order_count,
           COALESCE(SUM(o.total_inr) FILTER (WHERE o.status NOT IN ('cancelled','refunded')), 0)::bigint AS order_value_inr,
           MAX(o.created_at) AS last_order_at
         FROM orders o
         WHERE o.user_id IS NOT NULL
         GROUP BY o.user_id
       ) agg ON agg.user_id = u.id
       ${where}
       ORDER BY u.full_name ASC NULLS LAST, u.email ASC
       LIMIT $${values.length + 1} OFFSET $${values.length + 2}`,
      [...values, pageSize, (page - 1) * pageSize]
    );
    const total = Number(count.rows[0]?.total || 0);
    return NextResponse.json({
      customers: rows.rows, page, pageSize, total,
      totalPages: Math.max(1, Math.ceil(total / pageSize)),
    }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("Admin customer directory failed:", error);
    return NextResponse.json({ error: "Unable to load the customer directory. Confirm the customer database is available." }, { status: 503 });
  }
}
