import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getAdminActor } from "@/lib/admin-auth";
import { enforceRateLimit } from "@/lib/rate-limit";

export const runtime = "nodejs";

export async function GET(req: NextRequest) {
  const limited = await enforceRateLimit(req, "admin_stats_read", 60, 300);
  if (limited) return limited;
  if (!(await getAdminActor(req, "analytics"))) return NextResponse.json({ error: "Unauthorized access" }, { status: 401 });
  try {
    const [orders, products, bookings, sponsorships, customers, trend, communityPending, supportOpen, connectEvents] = await Promise.all([
      db.query(`SELECT COUNT(*)::int AS total_orders,
        COALESCE(SUM(total_inr) FILTER (WHERE payment_status = 'paid'),0)::bigint AS collected_revenue,
        COUNT(*) FILTER (WHERE status IN ('pending_confirmation','paid','processing'))::int AS open_orders,
        COUNT(*) FILTER (WHERE status = 'pending_confirmation')::int AS pending_orders
        FROM orders WHERE status <> 'cancelled'`),
      db.query(`SELECT COUNT(DISTINCT p.id)::int AS total_products,
        COALESCE(SUM(v.stock_qty),0)::int AS total_stock
        FROM products p LEFT JOIN product_variants v ON v.product_id=p.id
        WHERE p.is_active=TRUE`),
      db.query(`SELECT COUNT(*) FILTER (WHERE status='confirmed')::int AS active_bookings,
        COUNT(*) FILTER (WHERE status='pending')::int AS pending_bookings,
        COUNT(*)::int AS total_bookings FROM bookings`),
      db.query(`SELECT COUNT(*) FILTER (WHERE status='active')::int AS active_sponsorships,
        COUNT(*) FILTER (WHERE status='pending')::int AS pending_sponsorships,
        COUNT(*)::int AS total_sponsorships FROM sponsorships`),
      db.query("SELECT COUNT(*)::int AS total_customers FROM users WHERE role='customer'"),
      db.query(`SELECT to_char(day,'DD Mon') AS day,
        COALESCE(SUM(o.total_inr) FILTER (WHERE o.payment_status='paid'),0)::bigint AS revenue,
        COUNT(o.id)::int AS orders
        FROM generate_series((NOW() AT TIME ZONE 'Asia/Kolkata')::date - INTERVAL '13 days', (NOW() AT TIME ZONE 'Asia/Kolkata')::date, INTERVAL '1 day') AS calendar(day)
        LEFT JOIN orders o ON (o.created_at AT TIME ZONE 'Asia/Kolkata')::date=calendar.day::date
        GROUP BY calendar.day ORDER BY calendar.day`),
      db.query("SELECT COUNT(*)::int AS count FROM community_posts WHERE status = 'pending'").catch((err) => { console.error("Stats community_posts failed:", err); return { rows: [{ count: 0 }] }; }),
      db.query("SELECT COUNT(*)::int AS count FROM support_tickets WHERE status IN ('open','in_progress')").catch((err) => { console.error("Stats support_tickets failed:", err); return { rows: [{ count: 0 }] }; }),
      db.query(`SELECT event_name, COALESCE(platform,'other') AS platform, COUNT(*)::int AS count
        FROM public.connect_card_events
        WHERE created_at >= NOW() - INTERVAL '30 days'
        GROUP BY event_name, platform ORDER BY count DESC`).catch((err) => { console.error("Stats connect_card_events failed:", err); return { rows: [] }; }),
    ]);
    const connectTotals = (connectEvents.rows as Array<{event_name:string; platform:string; count:number}>).reduce((acc, row) => {
      acc.total += Number(row.count || 0);
      if (row.event_name === "share_intent_open") acc.shareIntents += Number(row.count || 0);
      if (row.event_name === "social_profile_open") acc.profileOpens += Number(row.count || 0);
      if (row.event_name === "product_share_open") acc.productShares += Number(row.count || 0);
      if (["whatsapp_contact_open", "email_contact_open", "contact_page_open"].includes(row.event_name)) acc.contactActions += Number(row.count || 0);
      if (["farm_location_open", "farm_tour_open"].includes(row.event_name)) acc.farmActions += Number(row.count || 0);
      acc.platforms[row.platform] = (acc.platforms[row.platform] || 0) + Number(row.count || 0);
      return acc;
    }, { total: 0, shareIntents: 0, profileOpens: 0, productShares: 0, contactActions: 0, farmActions: 0, platforms: {} as Record<string, number> });

    return NextResponse.json({
      connectCard: {
        ...connectTotals,
        byPlatform: Object.entries(connectTotals.platforms).map(([platform, count]) => ({ platform, count })).sort((a, b) => b.count - a.count),
      },
      orders: Number(orders.rows[0]?.total_orders || 0),
      revenue: Number(orders.rows[0]?.collected_revenue || 0),
      openOrders: Number(orders.rows[0]?.open_orders || 0),
      pendingOrders: Number(orders.rows[0]?.pending_orders || 0),
      products: Number(products.rows[0]?.total_products || 0),
      inventory: Number(products.rows[0]?.total_stock || 0),
      bookings: Number(bookings.rows[0]?.active_bookings || 0),
      pendingBookings: Number(bookings.rows[0]?.pending_bookings || 0),
      totalBookings: Number(bookings.rows[0]?.total_bookings || 0),
      sponsorships: Number(sponsorships.rows[0]?.active_sponsorships || 0),
      pendingSponsorships: Number(sponsorships.rows[0]?.pending_sponsorships || 0),
      totalSponsorships: Number(sponsorships.rows[0]?.total_sponsorships || 0),
      pendingCommunity: Number(communityPending.rows[0]?.count || 0),
      openTickets: Number(supportOpen.rows[0]?.count || 0),
      customers: Number(customers.rows[0]?.total_customers || 0),
      trend: trend.rows,
    }, { headers: { "Cache-Control": "no-store" } });
  } catch (err) {
    console.error("Admin analytics query failed:", err);
    return NextResponse.json({ error: "Unable to load analytics. Check the database connection and required migrations." }, { status: 503 });
  }
}
