"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import ShareButton from "@/components/ShareButton";
import { getSavedReferralCode, saveReferralCode } from "@/components/ReferralTracker";
import { trackPurchaseConfirmed } from "@/lib/analytics";
import { GoogleCustomerReviewsOptIn } from "@/components/GoogleCustomerReviews";
import { isGoogleReviewsEligible } from "@/lib/order-delivery";
import { validateCustomerInputs } from "@/lib/customer-input-validation";

type PaymentMethod = "cash_on_delivery" | "manual_upi" | "razorpay";

export type OrderSuccessMeta = {
  discountInr: number;
  couponCode: string | null;
  estimatedDeliveryDate: string;
  customerEmail: string;
  googleReviewsEligible: boolean;
};

type Props = {
  items: { sku: string; quantity: number }[];
  subtotalInr?: number;
  onSuccess: (orderNumber: string, paymentMethod: PaymentMethod, totalInr: number, meta?: OrderSuccessMeta) => void;
};

type AppliedCoupon = {
  code: string;
  title: string;
  discountInr: number;
  sampleItem: string | null;
};

const inputClass = "mt-1 w-full rounded-xl border border-[#d7ccb0] bg-white p-3 text-sm text-[#123320]";
const RAZORPAY_PUBLIC_ENABLED = process.env.NEXT_PUBLIC_ENABLE_RAZORPAY === "true";

type RazorpaySuccess = { razorpay_order_id: string; razorpay_payment_id: string; razorpay_signature: string };
type RazorpayInstance = { open: () => void };
declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => RazorpayInstance;
  }
}

type RazorpayGateway = { keyId: string; razorpayOrderId: string; amountPaise: number; currency: string; orderNumber: string };

function loadRazorpayScript(): Promise<boolean> {
  if (typeof window === "undefined") return Promise.resolve(false);
  if (window.Razorpay) return Promise.resolve(true);
  return new Promise((resolve) => {
    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.async = true;
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

// Opens the Razorpay payment window and resolves only after the server has verified the payment signature.
async function collectRazorpayPayment(
  gateway: RazorpayGateway,
  customer: { name: string; email: string; phone: string }
): Promise<void> {
  const loaded = await loadRazorpayScript();
  const Razorpay = window.Razorpay;
  if (!loaded || !Razorpay) {
    throw new Error("Could not load the secure payment window. Your order is saved; press Place Order again to retry payment.");
  }
  await new Promise<void>((resolve, reject) => {
    let handled = false;
    const instance = new Razorpay({
      key: gateway.keyId,
      amount: gateway.amountPaise,
      currency: gateway.currency,
      name: "Lado Organics",
      description: `Order ${gateway.orderNumber}`,
      order_id: gateway.razorpayOrderId,
      prefill: { name: customer.name, email: customer.email, contact: customer.phone },
      theme: { color: "#123320" },
      handler: (response: RazorpaySuccess) => {
        handled = true;
        fetch("/api/payments/verify", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            razorpay_order_id: response.razorpay_order_id,
            razorpay_payment_id: response.razorpay_payment_id,
            razorpay_signature: response.razorpay_signature,
          }),
        })
          .then(async (res) => {
            const data = await res.json().catch(() => null);
            if (!res.ok || !data?.verified) {
              throw new Error(data?.error || "We could not verify the payment. Please contact support before paying again.");
            }
            resolve();
          })
          .catch((err) => reject(err instanceof Error ? err : new Error("We could not verify the payment. Please contact support before paying again.")));
      },
      modal: {
        ondismiss: () => {
          if (!handled) reject(new Error("Payment was not completed. Your order is saved; press Place Order again to retry payment."));
        },
      },
    });
    instance.open();
  });
}

export default function ManualCheckout({ items, subtotalInr = 0, onSuccess }: Props) {
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("cash_on_delivery");
  const idempotencyKey = useRef<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [placed, setPlaced] = useState<{
    orderNumber: string;
    totalInr: number;
    discountInr: number;
    couponCode: string | null;
    paymentMethod: PaymentMethod;
    message: string;
    customerEmail: string;
    estimatedDeliveryDate: string;
    googleReviewsEligible: boolean;
  } | null>(null);
  const [details, setDetails] = useState({
    customerName: "",
    email: "",
    phone: "",
    addressLine1: "",
    addressLine2: "",
    city: "",
    state: "",
    postalCode: "",
  });
  const [referralCode, setReferralCode] = useState("");
  const [giftNote, setGiftNote] = useState("");
  const [couponInput, setCouponInput] = useState("");
  const [couponChecking, setCouponChecking] = useState(false);
  const [couponError, setCouponError] = useState("");
  const [appliedCoupon, setAppliedCoupon] = useState<AppliedCoupon | null>(null);

  const itemsFingerprint = [...items]
    .map((i) => `${i.sku}:${i.quantity}`)
    .sort()
    .join("|");
  const detailsFingerprint = [
    details.customerName,
    details.email,
    details.phone,
    details.addressLine1,
    details.addressLine2,
    details.city,
    details.state,
    details.postalCode,
    appliedCoupon?.code || "",
    referralCode,
    giftNote,
  ].join("|");
  useEffect(() => {
    // Prevent replaying a stale order if cart, payment method, coupon, or delivery details change.
    idempotencyKey.current = null;
  }, [itemsFingerprint, paymentMethod, detailsFingerprint]);

  useEffect(() => {
    setReferralCode(getSavedReferralCode());
    const syncRef = () => setReferralCode(getSavedReferralCode());
    window.addEventListener("lado:referral-updated", syncRef);
    let active = true;
    fetch("/api/auth/session-profile", { cache: "no-store" })
      .then(async (response) => (response.ok ? response.json() : null))
      .then((result) => {
        if (!active || !result?.profile) return;
        const profile = result.profile;
        setDetails((current) => ({
          ...current,
          customerName: current.customerName || profile.display_name || "",
          email: current.email || profile.email || "",
          phone: current.phone || profile.phone || "",
          addressLine1: current.addressLine1 || profile.address_line1 || "",
          addressLine2: current.addressLine2 || profile.address_line2 || "",
          city: current.city || profile.city || "",
          state: current.state || profile.state || "",
          postalCode: current.postalCode || profile.postal_code || "",
        }));
      })
      .catch(() => undefined);
    return () => {
      active = false;
      window.removeEventListener("lado:referral-updated", syncRef);
    };
  }, []);

  const update = (field: keyof typeof details, value: string) =>
    setDetails((current) => ({ ...current, [field]: value }));

  const applyCoupon = async () => {
    const code = couponInput.trim().toUpperCase();
    if (!code) {
      setCouponError("Enter a coupon code such as BRONZE5, SILVER10, or PILANIPATRON.");
      return;
    }
    setCouponChecking(true);
    setCouponError("");
    try {
      const res = await fetch("/api/coupons/validate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code, subtotalInr: Math.max(1, subtotalInr), email: details.email.trim() || undefined }),
      });
      const data = await res.json();
      if (!res.ok || !data?.valid || !data?.coupon) {
        setAppliedCoupon(null);
        setCouponError(data?.error || "Could not apply this coupon.");
        return;
      }
      setAppliedCoupon({
        code: data.coupon.code,
        title: data.coupon.title,
        discountInr: Number(data.coupon.discountInr || 0),
        sampleItem: data.coupon.sampleItem || null,
      });
      setCouponInput(data.coupon.code);
    } catch {
      setCouponError("Unable to verify coupon right now.");
    } finally {
      setCouponChecking(false);
    }
  };

  const placeOrder = async (event: React.FormEvent) => {
    event.preventDefault();
    if (loading || placed) return;
    const fieldErrors = validateCustomerInputs({
      customerName: details.customerName, email: details.email, phone: details.phone,
      addressLine1: details.addressLine1, addressLine2: details.addressLine2,
      city: details.city, state: details.state, postalCode: details.postalCode,
    });
    if (Object.keys(fieldErrors).length > 0) {
      setError(Object.values(fieldErrors).join(" "));
      return;
    }
    setLoading(true);
    setError("");
    try {
      idempotencyKey.current ||= crypto.randomUUID();
      const response = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json", "Idempotency-Key": idempotencyKey.current },
        body: JSON.stringify({
          ...details,
          items,
          paymentMethod,
          referralCode,
          couponCode: appliedCoupon?.code || undefined,
          giftNote: giftNote.trim() || undefined,
        }),
      });
      const result = await response.json();
      if (!response.ok) {
        const fieldErrors = result.fieldErrors && typeof result.fieldErrors === "object"
          ? Object.values(result.fieldErrors).filter((message): message is string => typeof message === "string").join(" ")
          : "";
        throw new Error(fieldErrors || result.error || "Unable to place your order.");
      }
      const confirmedMethod = result.paymentMethod;
      const confirmedTotal = Number(result.totalInr);
      if (
        typeof result.orderNumber !== "string" ||
        !result.orderNumber.trim() ||
        (confirmedMethod !== "cash_on_delivery" &&
          confirmedMethod !== "manual_upi" &&
          confirmedMethod !== "razorpay") ||
        !Number.isFinite(confirmedTotal) ||
        confirmedTotal < 0
      ) {
        throw new Error(
          "We received an unexpected order confirmation. Please contact the Lado team before retrying."
        );
      }

      let paidOnline = false;
      if (confirmedMethod === "razorpay") {
        if (!result.orderId) {
          throw new Error("Order recorded, but online payment could not start. Please contact WhatsApp support.");
        }
        const gwRes = await fetch("/api/payments/create-order", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ orderId: result.orderId }),
        });
        const gwData = await gwRes.json();
        if (!gwRes.ok) {
          throw new Error(gwData?.error || "Order recorded, but online gateway initiation failed. Contact WhatsApp support.");
        }
        await collectRazorpayPayment(gwData as RazorpayGateway, {
          name: details.customerName,
          email: details.email,
          phone: details.phone,
        });
        paidOnline = true;
      }

      const confirmedMeta: OrderSuccessMeta = {
        discountInr: Number(result.discountInr || 0),
        couponCode: typeof result.couponCode === "string" ? result.couponCode : null,
        customerEmail: typeof result.customer?.email === "string" ? result.customer.email : details.email.trim().toLowerCase(),
        estimatedDeliveryDate: typeof result.estimatedDeliveryDate === "string" ? result.estimatedDeliveryDate : "",
        googleReviewsEligible: isGoogleReviewsEligible({
          paymentMethod: confirmedMethod,
          paymentCompleted: paidOnline,
          idempotentReplay: paidOnline ? false : result.isIdempotentReplay === true,
        }),
      };
      setPlaced({
        orderNumber: result.orderNumber,
        totalInr: confirmedTotal,
        discountInr: confirmedMeta.discountInr,
        couponCode: confirmedMeta.couponCode,
        paymentMethod: confirmedMethod,
        message: paidOnline
          ? "Payment received and verified. Thank you! Our Pilani team will now prepare your order."
          : typeof result.message === "string" ? result.message : "Your order has been recorded.",
        customerEmail: confirmedMeta.customerEmail,
        estimatedDeliveryDate: confirmedMeta.estimatedDeliveryDate,
        googleReviewsEligible: confirmedMeta.googleReviewsEligible,
      });
      trackPurchaseConfirmed({
        transactionId: result.orderNumber,
        valueInr: confirmedTotal,
        coupon: confirmedMeta.couponCode,
        items: items.map((item) => ({ item_id: item.sku, item_name: item.sku, quantity: item.quantity })),
      });
      onSuccess(result.orderNumber, confirmedMethod, confirmedTotal, confirmedMeta);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to place your order.");
    } finally {
      setLoading(false);
    }
  };

  if (placed) {
    const whatsapp = (process.env.NEXT_PUBLIC_WHATSAPP_NUMBER || "").replace(/\D/g, "");
    const message = encodeURIComponent(
      `Namaste Lado Organics, I have placed order ${placed.orderNumber} for ₹${placed.totalInr.toLocaleString("en-IN")}. Please confirm my order.` +
        (placed.paymentMethod === "manual_upi"
          ? " Please share your UPI payment details."
          : placed.paymentMethod === "razorpay"
            ? " I selected Online Gateway."
            : " I selected Cash on Delivery.")
    );
    return (
      <div className="rounded-2xl border border-green-200 bg-green-50 p-5 text-sm text-green-900 space-y-3">
        <h3 className="text-lg font-serif font-bold">Thank you! Your order is placed.</h3>
        {placed.googleReviewsEligible && placed.customerEmail && /^\d{4}-\d{2}-\d{2}$/.test(placed.estimatedDeliveryDate) && (
          <GoogleCustomerReviewsOptIn orderId={placed.orderNumber} email={placed.customerEmail} estimatedDeliveryDate={placed.estimatedDeliveryDate} />
        )}
        <p className="font-mono font-bold">Order #{placed.orderNumber}</p>
        <p>{placed.message}</p>
        {placed.discountInr > 0 && placed.couponCode && (
          <p className="text-xs font-semibold text-emerald-800">
            Coupon {placed.couponCode} saved ₹{placed.discountInr.toLocaleString("en-IN")} on this order.
          </p>
        )}
        <p className="font-semibold">Order total: ₹{placed.totalInr.toLocaleString("en-IN")}</p>
        {/^\d{4}-\d{2}-\d{2}$/.test(placed.estimatedDeliveryDate) && (
          <p className="text-xs text-emerald-900">Estimated delivery: {new Date(placed.estimatedDeliveryDate + "T00:00:00Z").toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" })} (10 days after order)</p>
        )}
        {whatsapp ? (
          <a
            href={`https://wa.me/${whatsapp}?text=${message}`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex rounded-full bg-green-700 px-5 py-3 font-bold text-white"
          >
            {placed.paymentMethod === "manual_upi" ? "Get UPI payment details on WhatsApp" : "Confirm order on WhatsApp"}
          </a>
        ) : (
          <p className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-amber-900">
            WhatsApp support is not configured on this website yet. Your order is recorded; please use the Contact page to reach our team.
          </p>
        )}
        <div className="flex flex-wrap items-center gap-3 pt-1">
          <ShareButton
            title="Just ordered from Lado Organics, Pilani!"
            text="I just ordered pure farm goods from Lado Organics in Pilani, Rajasthan. Explore the store:"
            path="/"
            label="Share Lado Organics"
            variant="light"
            compact
          />
          <Link
            href="/dashboard/orders"
            className="text-xs font-semibold underline"
          >
            View Order History (sign in required)
          </Link>
        </div>
      </div>
    );
  }

  const effectiveTotal = Math.max(1, subtotalInr - (appliedCoupon?.discountInr || 0));

  return (
    <form onSubmit={placeOrder} className="space-y-4 text-[#123320]">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <label className="block text-xs font-semibold text-[#3b473a]">
          Full name *
          <input required maxLength={100} autoComplete="name" value={details.customerName} onChange={(e) => update("customerName", e.target.value)} className={inputClass} />
        </label>
        <label className="block text-xs font-semibold text-[#3b473a]">
          Email *
          <input required type="email" maxLength={254} autoComplete="email" inputMode="email" value={details.email} onChange={(e) => update("email", e.target.value)} className={inputClass} />
        </label>
        <label className="block text-xs font-semibold text-[#3b473a]">
          Phone number *
          <input required type="tel" maxLength={20} autoComplete="tel" inputMode="tel" title="Enter a valid 10-digit Indian mobile number, optionally with +91." value={details.phone} onChange={(e) => update("phone", e.target.value)} className={inputClass} />
        </label>
        <label className="block text-xs font-semibold text-[#3b473a]">
          PIN code *
          <input required inputMode="numeric" pattern="[1-9][0-9]{5}" maxLength={6} autoComplete="postal-code" value={details.postalCode} onChange={(e) => update("postalCode", e.target.value)} className={inputClass} />
        </label>
      </div>
      <label className="block text-xs font-semibold text-[#3b473a]">
        Address line 1 *
        <input required maxLength={180} autoComplete="address-line1" value={details.addressLine1} onChange={(e) => update("addressLine1", e.target.value)} className={inputClass} />
      </label>
      <label className="block text-xs font-semibold text-[#3b473a]">
        Address line 2
        <input maxLength={180} autoComplete="address-line2" value={details.addressLine2} onChange={(e) => update("addressLine2", e.target.value)} className={inputClass} />
      </label>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <label className="block text-xs font-semibold text-[#3b473a]">
          City *
          <input required maxLength={80} autoComplete="address-level2" value={details.city} onChange={(e) => update("city", e.target.value)} className={inputClass} />
        </label>
        <label className="block text-xs font-semibold text-[#3b473a]">
          State *
          <input required maxLength={80} autoComplete="address-level1" value={details.state} onChange={(e) => update("state", e.target.value)} className={inputClass} />
        </label>
      </div>

      {/* Loyalty Tier Coupon Redemption */}
      <div className="rounded-xl border border-[#d7ccb0] bg-[#fffdf7] p-3">
        <label htmlFor="checkout-coupon" className="block text-xs font-semibold text-[#3b473a]">
          Lado Rewards Coupon (optional — e.g. BRONZE5, SILVER10)
        </label>
        <div className="mt-1.5 flex gap-2">
          <input
            id="checkout-coupon"
            maxLength={32}
            placeholder="Enter coupon code"
            value={couponInput}
            onChange={(e) => {
              setCouponInput(e.target.value.toUpperCase());
              setCouponError("");
            }}
            className="flex-1 rounded-xl border border-[#d7ccb0] bg-white px-3 py-2 text-sm uppercase text-[#123320]"
          />
          <button
            type="button"
            disabled={couponChecking || items.length === 0}
            onClick={() => void applyCoupon()}
            className="rounded-xl bg-[#123320] px-4 py-2 text-xs font-bold text-[#fffaf0] hover:bg-[#1a472d] disabled:opacity-50"
          >
            {couponChecking ? "Checking…" : "Apply"}
          </button>
        </div>
        {appliedCoupon && (
          <div className="mt-2 flex items-center justify-between gap-2 rounded-lg bg-emerald-50 px-3 py-2 text-xs text-emerald-900">
            <span>
              <strong>{appliedCoupon.code}</strong> applied: −₹{appliedCoupon.discountInr.toLocaleString("en-IN")}
              {appliedCoupon.sampleItem ? ` + ${appliedCoupon.sampleItem}` : ""}
            </span>
            <button
              type="button"
              onClick={() => {
                setAppliedCoupon(null);
                setCouponInput("");
              }}
              className="font-bold underline"
            >
              Remove
            </button>
          </div>
        )}
        {couponError && <p className="mt-1.5 text-xs text-red-700">{couponError}</p>}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <label className="block text-xs font-semibold text-[#3b473a]">
          Referral code (optional)
          <input
            maxLength={24}
            placeholder="e.g. LADO-9A2B1"
            value={referralCode}
            onChange={(e) => {
              const val = e.target.value.toUpperCase();
              setReferralCode(val);
              saveReferralCode(val);
            }}
            className={`${inputClass} uppercase`}
          />
        </label>
        <label className="block text-xs font-semibold text-[#3b473a]">
          Gift note / delivery instruction (optional)
          <input
            maxLength={240}
            placeholder="Add handwritten family message or note"
            value={giftNote}
            onChange={(e) => setGiftNote(e.target.value)}
            className={inputClass}
          />
        </label>
      </div>

      <fieldset className="space-y-2">
        <legend className="text-xs font-bold uppercase tracking-wider text-[#123320]">Choose payment method</legend>
        <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-[#d7ccb0] bg-[#fffdf7] p-3">
          <input type="radio" name="paymentMethod" value="cash_on_delivery" checked={paymentMethod === "cash_on_delivery"} onChange={() => setPaymentMethod("cash_on_delivery")} className="mt-1" />
          <span><strong className="block text-sm text-[#123320]">Cash on Delivery</strong><span className="text-xs text-[#515e52]">Pay when your order arrives.</span></span>
        </label>
        <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-[#d7ccb0] bg-[#fffdf7] p-3">
          <input type="radio" name="paymentMethod" value="manual_upi" checked={paymentMethod === "manual_upi"} onChange={() => setPaymentMethod("manual_upi")} className="mt-1" />
          <span><strong className="block text-sm text-[#123320]">UPI (manual payment)</strong><span className="text-xs text-[#515e52]">Place your order first; we will share UPI payment instructions on WhatsApp.</span></span>
        </label>
        {RAZORPAY_PUBLIC_ENABLED && (
          <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-[#d7ccb0] bg-[#fffdf7] p-3">
            <input type="radio" name="paymentMethod" value="razorpay" checked={paymentMethod === "razorpay"} onChange={() => setPaymentMethod("razorpay")} className="mt-1" />
            <span><strong className="block text-sm text-[#123320]">Online Cards / UPI / Netbanking (Razorpay)</strong><span className="text-xs text-[#515e52]">Verified instant online gateway checkout.</span></span>
          </label>
        )}
      </fieldset>

      {subtotalInr > 0 && appliedCoupon && (
        <div className="flex items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm font-bold text-[#123320]">
          <span>Estimated payable after {appliedCoupon.code}</span>
          <span>₹{effectiveTotal.toLocaleString("en-IN")}</span>
        </div>
      )}

      <div className="rounded-xl border border-[#d7ccb0] bg-[#fffdf7] p-3 text-xs leading-6 text-[#515e52]">
        The amount shown is confirmed securely on our server when you place your order. Delivery charges, if applicable, are confirmed manually by our Pilani team before dispatch. For UPI, do not treat an order as paid until receipt is verified.
      </div>
      {error && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-800">{error}</p>}
      <button type="submit" disabled={loading || items.length === 0} className="w-full primary-btn rounded-xl py-4 text-sm font-bold shadow-lg disabled:opacity-50">
        {loading ? "Placing your order..." : "Place Order"}
      </button>
      <p className="text-[10px] text-center text-[#515e52]">
        Orders are reviewed by our Pilani farm team before dispatch. No-return policy applies cleanly; reach Support for any packaging/transit care.
      </p>
    </form>
  );
}
