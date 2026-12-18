import { NextRequest, NextResponse } from "next/server";
import { metric } from "@vercel/functions";
import { db } from "@/lib/db";
import { getCustomerIdentity } from "@/lib/customer-auth";
import { enforceRateLimit } from "@/lib/rate-limit";

export const runtime = "nodejs";

type EssentialsRequest = {
  frequencyDays?: unknown;
  quantity?: unknown;
  productInterest?: unknown;
};

const ALLOWED_CADENCES = new Set([7, 14, 15, 30, 45, 60, 90]);

export async function POST(req: NextRequest) {
  const rateLimited = await enforceRateLimit(req, "subscriptions", 5, 3600);
  if (rateLimited) return rateLimited;
  try {
    const customer = await getCustomerIdentity(req);
    if (!customer) {
      return NextResponse.json(
        { error: "Please sign in to submit an Essentials Club enquiry." },
        { status: 401 }
      );
    }

    let body: EssentialsRequest;
    try {
      body = await req.json();
    } catch {
      return NextResponse.json({ error: "Invalid Essentials Club enquiry." }, { status: 400 });
    }

    const frequencyDays = Number(body.frequencyDays);
    const quantity = Number(body.quantity);
    const productInterest = typeof body.productInterest === "string"
      ? body.productInterest.trim().slice(0, 100)
      : "Essentials Club products";

    if (!ALLOWED_CADENCES.has(frequencyDays) ||
        !Number.isInteger(quantity) || quantity < 1 || quantity > 20 ||
        !productInterest) {
      return NextResponse.json(
        { error: "Choose a valid delivery frequency (15, 30, 45, or 60 days), product and quantity (1–20)." },
        { status: 400 }
      );
    }

    const interest = `Repeat-delivery enquiry | Product: ${productInterest} | Frequency: every ${frequencyDays} days | Quantity: ${quantity}`;
    await db.query(
      `INSERT INTO prelaunch_waitlist (email, product_interest, status, cadence_days, next_reminder_at)
       VALUES ($1, $2, 'active', $3, NOW() + make_interval(days => $3))
       ON CONFLICT (email, product_interest) DO UPDATE
         SET status = 'active',
             cadence_days = EXCLUDED.cadence_days,
             next_reminder_at = EXCLUDED.next_reminder_at,
             updated_at = NOW()`,
      [customer.email, interest, frequencyDays]
    );

    metric("subscriptions.enquiry", 1, { outcome: "created" });
    return NextResponse.json({
      ok: true,
      status: "enquiry_recorded",
      message: "Your repeat-delivery plan preference has been recorded. You can pause, skip, or change delivery intervals anytime in My Journey → Essentials Club. No automatic billing has been started.",
    }, {
      headers: { "Cache-Control": "no-store" },
    });
  } catch (error) {
    console.error("Essentials Club enquiry failed:", error);
    return NextResponse.json(
      { error: "We could not record your enquiry. Please try again later." },
      { status: 503 }
    );
  }
}
