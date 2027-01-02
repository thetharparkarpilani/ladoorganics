import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "crypto";
import { metric, waitUntil } from "@vercel/functions";
import { triggerAutomationEvent } from "@/lib/admin-automation";
import { db } from "@/lib/db";
import { enqueueOrderNotifications } from "@/lib/notification-outbox";
import { getCustomerIdentity } from "@/lib/customer-auth";
import { enforceRateLimit } from "@/lib/rate-limit";
import { normalizeReferralCode } from "@/lib/referrals";
import { normalizeCouponCode, validateCouponForCheckout, type ValidatedCoupon } from "@/lib/coupons";
import { sendCustomerWebPush } from "@/lib/web-push";
import { validateCustomerInputs, normalizeIndianMobile } from "@/lib/customer-input-validation";
import { getEstimatedDeliveryDate } from "@/lib/order-delivery";

export const runtime = "nodejs";

type Body = {
  items?: { sku: string; quantity: number }[];
  paymentMethod?: "cash_on_delivery" | "manual_upi" | "razorpay";
  customerName?: string;
  email?: string;
  phone?: string;
  addressLine1?: string;
  addressLine2?: string;
  city?: string;
  state?: string;
  postalCode?: string;
  referralCode?: string;
  couponCode?: string;
  giftNote?: string;
};

const clean = (value: unknown, max: number) =>
  typeof value === "string" ? value.trim().slice(0, max) : "";

function isRazorpayEnabled(): boolean {
  return (
    process.env.ENABLE_RAZORPAY_CHECKOUT === "true" &&
    Boolean(process.env.RAZORPAY_KEY_ID?.trim()) &&
    Boolean(process.env.RAZORPAY_KEY_SECRET?.trim())
  );
}

export async function POST(req: NextRequest) {
  const startedAt = performance.now();
  const rateLimited = await enforceRateLimit(req, "orders", 5, 600);
  if (rateLimited) return rateLimited;
  const idempotencyKey = req.headers.get("idempotency-key")?.trim() || "";
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(idempotencyKey)) {
    return NextResponse.json({ error: "Checkout session expired. Please refresh your bag and try again." }, { status: 400 });
  }
  if (!process.env.DATABASE_URL) {
    return NextResponse.json({ error: "Ordering is temporarily unavailable. Please contact us on WhatsApp." }, { status: 503 });
  }

  let body: Body;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid checkout details." }, { status: 400 });
  }

  const method = body.paymentMethod;
  const allowGateway = isRazorpayEnabled();
  if (
    method !== "cash_on_delivery" &&
    method !== "manual_upi" &&
    !(method === "razorpay" && allowGateway)
  ) {
    return NextResponse.json({ error: "Please choose Cash on Delivery or UPI." }, { status: 400 });
  }

  const inputItems = Array.isArray(body.items) ? body.items : [];
  if (!inputItems.length || inputItems.length > 30) {
    return NextResponse.json({ error: "Your cart is empty or contains too many items." }, { status: 400 });
  }

  const quantities = new Map<string, number>();
  for (const item of inputItems) {
    const sku = clean(item?.sku, 80);
    const quantity = Number(item?.quantity);
    if (!sku || !Number.isInteger(quantity) || quantity < 1 || quantity > 20) {
      return NextResponse.json({ error: "One or more cart items are invalid." }, { status: 400 });
    }
    quantities.set(sku, (quantities.get(sku) || 0) + quantity);
  }
  if ([...quantities.values()].some(quantity => quantity > 20)) {
    return NextResponse.json({ error: "Maximum 20 units per product variant per order." }, { status: 400 });
  }

  const customerName = typeof body.customerName === "string" ? body.customerName.trim() : "";
  const customerIdentity = await getCustomerIdentity(req).catch((error) => {
    console.error("Customer identity lookup failed during checkout:", error);
    return null;
  });
  // Guest email is contact information only. Dashboard ownership is linked
  // exclusively through the verified, signed-in database user id.
  const email = customerIdentity?.email || (typeof body.email === "string" ? body.email.trim().toLowerCase() : "");
  const userId = customerIdentity?.databaseUserId || null;
  const phone = typeof body.phone === "string" ? body.phone.trim() : "";
  const address1 = typeof body.addressLine1 === "string" ? body.addressLine1.trim() : "";
  const address2 = typeof body.addressLine2 === "string" ? body.addressLine2.trim() : "";
  const city = typeof body.city === "string" ? body.city.trim() : "";
  const state = typeof body.state === "string" ? body.state.trim() : "";
  const postal = typeof body.postalCode === "string" ? body.postalCode.trim() : "";
  const referralCode = normalizeReferralCode(body.referralCode);
  const requestedCouponCode = normalizeCouponCode(body.couponCode);
  const giftNote = clean(body.giftNote, 240);
  const address = [address1, address2, city, state, postal, "India"].filter(Boolean).join(", ");

  const customerInputErrors = validateCustomerInputs({
    customerName, email, phone, addressLine1: address1, addressLine2: address2,
    city, state, postalCode: postal,
  });
  if (Object.keys(customerInputErrors).length > 0) {
    return NextResponse.json({
      error: "Please correct the highlighted customer and delivery details.",
      fieldErrors: customerInputErrors,
    }, { status: 400 });
  }
  const normalizedPhone = normalizeIndianMobile(phone)!;

  let client: Awaited<ReturnType<typeof db.getClient>>;
  try {
    client = await db.getClient();
  } catch (error) {
    console.error("Order database connection failed:", error);
    return NextResponse.json(
      { error: "Ordering is temporarily unavailable because the order database could not be reached. Your cart has not been submitted; please try again later or contact us on WhatsApp." },
      { status: 503 }
    );
  }

  try {
    await client.query("BEGIN");
    await client.query("SELECT pg_advisory_xact_lock(hashtext($1))", [idempotencyKey]);
    const existing = await client.query(
      "SELECT id, order_number, total_inr, discount_inr, coupon_code, payment_method, payment_status, created_at, guest_email FROM orders WHERE idempotency_key = $1 LIMIT 1",
      [idempotencyKey]
    );
    if (existing.rows[0]) {
      await client.query("ROLLBACK");
      return NextResponse.json({
        success: true,
        orderId: existing.rows[0].id,
        orderNumber: existing.rows[0].order_number,
        totalInr: Number(existing.rows[0].total_inr),
        discountInr: Number(existing.rows[0].discount_inr || 0),
        couponCode: existing.rows[0].coupon_code || null,
        paymentMethod: existing.rows[0].payment_method,
        paymentStatus: existing.rows[0].payment_status,
        customer: { email: existing.rows[0].guest_email || email },
        estimatedDeliveryDate: getEstimatedDeliveryDate(existing.rows[0].created_at),
        isIdempotentReplay: true,
        message: "This checkout was already submitted. Your original order is shown here."
      }, { headers: { "Cache-Control": "no-store" } });
    }
    // Limit unresolved COD exposure per verified account (or per guest email when unauthenticated).
    // Serialize behind an advisory lock keyed by identity/email so parallel requests cannot race.
    if (method === "cash_on_delivery") {
      const codLockKey = userId ? `cod:user:${userId}` : `cod:guest:${email.toLowerCase()}`;
      await client.query("SELECT pg_advisory_xact_lock(hashtext($1))", [codLockKey]);
      const openCod = await client.query(
        `SELECT COUNT(*)::int AS total
           FROM orders
          WHERE payment_method = 'cash_on_delivery'
            AND payment_status = 'pay_on_delivery'
            AND status IN ('pending_confirmation', 'processing', 'shipped')
            AND created_at > NOW() - INTERVAL '7 days'
            AND CASE
              WHEN $1::uuid IS NOT NULL THEN user_id = $1::uuid
              ELSE user_id IS NULL AND lower(COALESCE(guest_email, '')) = lower($2)
            END`,
        [userId, email]
      );
      if (Number(openCod.rows[0]?.total || 0) >= 3) {
        await client.query("ROLLBACK");
        return NextResponse.json({ error: "You already have three unpaid Cash on Delivery orders in progress. Please contact the team before placing another COD order." }, { status: 429 });
      }
    }

    const skus = [...quantities.keys()];
    const catalog = await client.query(
      `SELECT pv.sku, pv.label, pv.price_inr, pv.stock_qty, p.slug, p.name_en
       FROM product_variants pv
       JOIN products p ON p.id = pv.product_id
       WHERE pv.sku = ANY($1::text[]) AND p.is_active = TRUE
       ORDER BY pv.sku
       FOR UPDATE OF pv`,
      [skus]
    );

    if (catalog.rows.length !== skus.length) {
      await client.query("ROLLBACK");
      return NextResponse.json({ error: "A product in your cart is unavailable. Please refresh your cart." }, { status: 409 });
    }

    const lineItems = catalog.rows.map((product: {
      sku: string; label: string; price_inr: number; stock_qty: number; slug: string; name_en: string;
    }) => {
      const quantity = quantities.get(product.sku)!;
      if (Number(product.stock_qty) < quantity) throw new Error("INSUFFICIENT_STOCK");
      return { ...product, quantity };
    });

    const subtotal = lineItems.reduce(
      (sum: number, item: { price_inr: number; quantity: number }) => sum + Number(item.price_inr) * item.quantity,
      0
    );
    if (!Number.isSafeInteger(subtotal) || subtotal <= 0 || subtotal > 500000) {
      await client.query("ROLLBACK");
      return NextResponse.json({ error: "The order total is invalid. Please contact us for assistance." }, { status: 400 });
    }

    let appliedCoupon: ValidatedCoupon | null = null;
    let discountInr = 0;
    if (requestedCouponCode) {
      const couponCheck = await validateCouponForCheckout(client, requestedCouponCode, subtotal, userId, {
        lockForUpdate: true,
        customerEmail: email,
      });
      if (!couponCheck.valid) {
        await client.query("ROLLBACK");
        metric("orders.created", 1, { outcome: "coupon_invalid", method });
        return NextResponse.json({ error: couponCheck.reason }, { status: 400 });
      }
      appliedCoupon = couponCheck.coupon;
      discountInr = appliedCoupon.discountInr;
    }

    const total = Math.max(1, subtotal - discountInr);
    const orderId = randomUUID();
    const orderNumber = "LO-" + new Date().toISOString().slice(0, 10).replace(/-/g, "") + "-" + randomUUID().slice(0, 8).toUpperCase();
    const paymentStatus =
      method === "cash_on_delivery"
        ? "pay_on_delivery"
        : "awaiting_manual_payment";

    const insertedOrder = await client.query(
      `INSERT INTO orders
       (id, order_number, user_id, idempotency_key, guest_name, guest_email, guest_phone, shipping_summary, shipping_address,
        subtotal_inr, discount_inr, total_inr, coupon_code, gift_note, status, payment_method, payment_status)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$8,$9,$10,$11,$12,$13,'pending_confirmation',$14,$15)
       RETURNING created_at`,
      [
        orderId, orderNumber, userId, idempotencyKey, customerName, email, `+91${normalizedPhone}`, address,
        subtotal, discountInr, total, appliedCoupon?.code || null, giftNote || null, method, paymentStatus,
      ]
    );

    if (appliedCoupon) {
      const couponUpdate = await client.query(
        "UPDATE discount_coupons SET uses_count = uses_count + 1 WHERE id = $1::uuid AND uses_count < max_uses RETURNING id",
        [appliedCoupon.couponId]
      );
      if (!couponUpdate.rows[0]) {
        await client.query("ROLLBACK");
        return NextResponse.json({ error: "This coupon has reached its redemption limit." }, { status: 409 });
      }
      if (userId) {
        await client.query(
          `INSERT INTO coupon_redemptions (coupon_id, user_id, order_id)
           VALUES ($1::uuid, $2::uuid, $3::uuid)
           ON CONFLICT DO NOTHING`,
          [appliedCoupon.couponId, userId, orderId]
        );
      }
    }

    for (const item of lineItems) {
      await client.query(
        `INSERT INTO order_items (order_id, product_slug, variant_sku, item_title, unit_price_inr, quantity)
         VALUES ($1,$2,$3,$4,$5,$6)`,
        [orderId, item.slug, item.sku, item.name_en + " — " + item.label, Number(item.price_inr), item.quantity]
      );
      await client.query(
        "UPDATE product_variants SET stock_qty = stock_qty - $1 WHERE sku = $2",
        [item.quantity, item.sku]
      );
      await client.query(
        "INSERT INTO inventory_movements(product_variant_id,movement_type,quantity_delta,reference_type,reference_id,note,created_by) " +
        "SELECT id,'sale',$1 * -1,'order',$2,'Stock deducted for customer order checkout','checkout' FROM product_variants WHERE sku=$3",
        [item.quantity,orderId,item.sku]
      );
    }

    await client.query(
      `INSERT INTO payments (order_id, provider, idempotency_key, amount_inr, status)
       VALUES ($1,$2,$3,$4,'created')`,
      [orderId, method, randomUUID(), total]
    );

    if (referralCode) {
      await client.query("SAVEPOINT referral_apply");
      try {
        const referrerRes = await client.query(
          `SELECT id, email, referral_code
             FROM users
            WHERE upper(referral_code) = $1
            LIMIT 1`,
          [referralCode]
        );
        const referrer = referrerRes.rows[0] as { id: string; email?: string; referral_code?: string } | undefined;
        const isSelfReferral =
          !!referrer &&
          ((userId && referrer.id === userId) ||
            (referrer.email && referrer.email.toLowerCase() === email.toLowerCase()));
        if (referrer && !isSelfReferral) {
          await client.query("UPDATE orders SET referral_code = $2 WHERE id = $1", [
            orderId,
            referrer.referral_code || referralCode,
          ]);
          await client.query(
            `INSERT INTO referrals (referrer_user_id, referral_code, referred_email, referred_user_id, order_id, status)
             VALUES ($1, $2, $3, $4, $5, 'pending')
             ON CONFLICT DO NOTHING`,
            [referrer.id, referrer.referral_code || referralCode, email, userId, orderId]
          );
        }
        await client.query("RELEASE SAVEPOINT referral_apply");
      } catch {
        await client.query("ROLLBACK TO SAVEPOINT referral_apply").catch(() => undefined);
      }
    }

    if (method !== "razorpay") {
      await enqueueOrderNotifications(client, { orderId, orderNumber, customerName, customerEmail: email, customerPhone: phone, totalInr: total, paymentMethod: method === "cash_on_delivery" ? "Cash on Delivery" : "Manual UPI", paymentStatus });
    }
    await client.query("COMMIT");
    waitUntil(triggerAutomationEvent("stock_low", String(orderId), "system:order-created", { orderId, orderNumber, affectedSkuCount: skus.length }).catch((error) => console.error("Stock event automation failed:", error)));
    metric("orders.created", 1, { outcome: "success", method, coupon: appliedCoupon ? "applied" : "none" });
    metric("orders.duration_ms", performance.now() - startedAt, { outcome: "success" });

    if (userId && method !== "razorpay") {
      waitUntil(sendCustomerWebPush(userId, {
        title: `Order #${orderNumber} received`,
        body: `Thank you, ${customerName}! Your Lado Organics order (₹${total.toLocaleString("en-IN")}) is recorded from Pilani.`,
        url: "/dashboard/orders",
      }));
    }

    return NextResponse.json({
      success: true,
      orderId,
      orderNumber,
      subtotalInr: subtotal,
      discountInr,
      couponCode: appliedCoupon?.code || null,
      totalInr: total,
      paymentMethod: method,
      paymentStatus,
      customer: { name: customerName, email, phone },
      estimatedDeliveryDate: getEstimatedDeliveryDate(insertedOrder.rows[0].created_at),
      isIdempotentReplay: false,
      message: method === "cash_on_delivery"
        ? "Your order has been placed. Pay when it is delivered."
        : method === "razorpay"
          ? "Order created. Complete Razorpay verification to confirm payment."
          : "Your order has been placed. Please contact us on WhatsApp for UPI payment instructions.",
    });
  } catch (error) {
    await client.query("ROLLBACK").catch(() => undefined);
    metric("orders.created", 1, { outcome: "error" });
    metric("orders.duration_ms", performance.now() - startedAt, { outcome: "error" });
    if (error instanceof Error && error.message === "INSUFFICIENT_STOCK") {
      return NextResponse.json({ error: "One or more items do not have enough stock. Please update your cart." }, { status: 409 });
    }
    console.error("Lado Organics order creation failed:", error);
    return NextResponse.json({ error: "We could not place your order. Please try again or contact us on WhatsApp." }, { status: 500 });
  } finally {
    client.release();
  }
}
