import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getCustomerIdentity } from "@/lib/customer-auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Guest-safe profile lookup for storefront checkout auto-fill.
 * Returns HTTP 200 { authenticated: false } for signed-out visitors so browsing
 * /store, /, and /checkout never emits 401 console errors.
 */
export async function GET(req: NextRequest) {
  try {
    const customer = await getCustomerIdentity(req);
    if (!customer) {
      return NextResponse.json(
        { authenticated: false, profile: null },
        { headers: { "Cache-Control": "no-store" } }
      );
    }

    const res = await db.query(
      `SELECT display_name, email, phone, address_line1, address_line2, city, state, postal_code
         FROM customer_profiles
        WHERE auth_user_id = $1::uuid OR lower(email) = lower($2)
        LIMIT 1`,
      [customer.authUserId, customer.email]
    );

    const row = res.rows[0] || null;
    return NextResponse.json(
      {
        authenticated: true,
        profile: row
          ? {
              display_name: row.display_name || customer.fullName,
              email: row.email || customer.email,
              phone: row.phone || "",
              address_line1: row.address_line1 || "",
              address_line2: row.address_line2 || "",
              city: row.city || "",
              state: row.state || "",
              postal_code: row.postal_code || "",
            }
          : {
              display_name: customer.fullName,
              email: customer.email,
            },
      },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch {
    return NextResponse.json(
      { authenticated: false, profile: null },
      { headers: { "Cache-Control": "no-store" } }
    );
  }
}
