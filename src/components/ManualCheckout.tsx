"use client";

import React, { useEffect, useRef, useState } from "react";
import ShareButton from "@/components/ShareButton";
import { getSavedReferralCode, saveReferralCode } from "@/components/ReferralTracker";

type Props = {
  items: { sku: string; quantity: number }[];
  onSuccess: (orderNumber: string, paymentMethod: PaymentMethod, totalInr: number) => void;
};

type PaymentMethod = "cash_on_delivery" | "manual_upi";

const inputClass = "mt-1 w-full rounded-xl border border-[#d7ccb0] bg-white p-3 text-sm text-[#123320]";

export default function ManualCheckout({ items, onSuccess }: Props) {
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("cash_on_delivery");
  const idempotencyKey = useRef<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [placed, setPlaced] = useState<{ orderNumber: string; totalInr: number; paymentMethod: PaymentMethod; message: string } | null>(null);
  const [details, setDetails] = useState({
    customerName: "", email: "", phone: "", addressLine1: "", addressLine2: "", city: "", state: "", postalCode: ""
  });
  const [referralCode, setReferralCode] = useState("");

  useEffect(() => {
    setReferralCode(getSavedReferralCode());
    const syncRef = () => setReferralCode(getSavedReferralCode());
    window.addEventListener("lado:referral-updated", syncRef);
    let active = true;
    fetch("/api/auth/session-profile", { cache: "no-store" })
      .then(async response => response.ok ? response.json() : null)
      .then(result => {
        if (!active || !result?.profile) return;
        const profile = result.profile;
        setDetails(current => ({
          ...current,
          customerName: current.customerName || profile.display_name || "",
          email: current.email || profile.email || "",
          phone: current.phone || profile.phone || "",
          addressLine1: current.addressLine1 || profile.address_line1 || "",
          addressLine2: current.addressLine2 || profile.address_line2 || "",
          city: current.city || profile.city || "",
          state: current.state || profile.state || "",
          postalCode: current.postalCode || profile.postal_code || ""
        }));
      })
      .catch(() => undefined);
    return () => {
      active = false;
      window.removeEventListener("lado:referral-updated", syncRef);
    };
  }, []);

  const update = (field: keyof typeof details, value: string) =>
    setDetails(current => ({ ...current, [field]: value }));

  const placeOrder = async (event: React.FormEvent) => {
    event.preventDefault();
    if (loading || placed) return;
    setLoading(true);
    setError("");
    try {
      idempotencyKey.current ||= crypto.randomUUID();
      const response = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json", "Idempotency-Key": idempotencyKey.current },
        body: JSON.stringify({ ...details, items, paymentMethod, referralCode })
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Unable to place your order.");
      const confirmedMethod = result.paymentMethod;
      const confirmedTotal = Number(result.totalInr);
      if (typeof result.orderNumber !== "string" || !result.orderNumber.trim() ||
          (confirmedMethod !== "cash_on_delivery" && confirmedMethod !== "manual_upi") ||
          !Number.isFinite(confirmedTotal) || confirmedTotal < 0) {
        throw new Error("We received an unexpected order confirmation. Please contact the Lado team before retrying.");
      }
      setPlaced({
        orderNumber: result.orderNumber,
        totalInr: confirmedTotal,
        paymentMethod: confirmedMethod,
        message: typeof result.message === "string" ? result.message : "Your order has been recorded."
      });
      onSuccess(result.orderNumber, confirmedMethod, confirmedTotal);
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
      (placed.paymentMethod === "manual_upi" ? " Please share your UPI payment details." : " I selected Cash on Delivery.")
    );
    return (
      <div className="rounded-2xl border border-green-200 bg-green-50 p-5 text-sm text-green-900 space-y-3">
        <h3 className="text-lg font-serif font-bold">Thank you! Your order is placed.</h3>
        <p className="font-mono font-bold">Order #{placed.orderNumber}</p>
        <p>{placed.message}</p>
        <p className="font-semibold">Order total: ₹{placed.totalInr.toLocaleString("en-IN")}</p>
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
          <button type="button" onClick={() => window.location.href = "/dashboard/orders"} className="text-xs font-semibold underline">
            View Order History (sign in required)
          </button>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={placeOrder} className="space-y-4 text-[#123320]">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <label className="block text-xs font-semibold text-[#3b473a]">Full name *
          <input required maxLength={100} autoComplete="name" value={details.customerName} onChange={e => update("customerName", e.target.value)} className={inputClass} />
        </label>
        <label className="block text-xs font-semibold text-[#3b473a]">Email *
          <input required type="email" maxLength={254} autoComplete="email" value={details.email} onChange={e => update("email", e.target.value)} className={inputClass} />
        </label>
        <label className="block text-xs font-semibold text-[#3b473a]">Phone number *
          <input required type="tel" maxLength={20} autoComplete="tel" value={details.phone} onChange={e => update("phone", e.target.value)} className={inputClass} />
        </label>
        <label className="block text-xs font-semibold text-[#3b473a]">PIN code *
          <input required inputMode="numeric" pattern="[0-9]{6}" maxLength={6} autoComplete="postal-code" value={details.postalCode} onChange={e => update("postalCode", e.target.value)} className={inputClass} />
        </label>
      </div>
      <label className="block text-xs font-semibold text-[#3b473a]">Address line 1 *
        <input required maxLength={180} autoComplete="address-line1" value={details.addressLine1} onChange={e => update("addressLine1", e.target.value)} className={inputClass} />
      </label>
      <label className="block text-xs font-semibold text-[#3b473a]">Address line 2
        <input maxLength={180} autoComplete="address-line2" value={details.addressLine2} onChange={e => update("addressLine2", e.target.value)} className={inputClass} />
      </label>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <label className="block text-xs font-semibold text-[#3b473a]">City *
          <input required maxLength={80} autoComplete="address-level2" value={details.city} onChange={e => update("city", e.target.value)} className={inputClass} />
        </label>
        <label className="block text-xs font-semibold text-[#3b473a]">State *
          <input required maxLength={80} autoComplete="address-level1" value={details.state} onChange={e => update("state", e.target.value)} className={inputClass} />
        </label>
      </div>
      <label className="block text-xs font-semibold text-[#3b473a]">Referral code (optional)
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

      <fieldset className="space-y-2">
        <legend className="text-xs font-bold uppercase tracking-wider">Choose payment method</legend>
        <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-3">
          <input type="radio" name="paymentMethod" value="cash_on_delivery" checked={paymentMethod === "cash_on_delivery"} onChange={() => setPaymentMethod("cash_on_delivery")} className="mt-1" />
          <span><strong className="block text-sm">Cash on Delivery</strong><span className="text-xs text-[var(--muted)]">Pay when your order arrives.</span></span>
        </label>
        <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-3">
          <input type="radio" name="paymentMethod" value="manual_upi" checked={paymentMethod === "manual_upi"} onChange={() => setPaymentMethod("manual_upi")} className="mt-1" />
          <span><strong className="block text-sm">UPI (manual payment)</strong><span className="text-xs text-[var(--muted)]">Place your order first; we will share UPI payment instructions on WhatsApp.</span></span>
        </label>
      </fieldset>

      <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-3 text-xs leading-6 text-[var(--muted)]">The amount shown is the product subtotal recorded at checkout. Delivery charges and any applicable taxes are not calculated online yet. Our team will confirm delivery availability and the full payable amount with you before dispatch. For UPI, wait for the team’s payment instructions and verification; do not treat this order as paid until receipt is confirmed.</div>
      {error && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-800">{error}</p>}
      <button type="submit" disabled={loading || items.length === 0} className="w-full primary-btn rounded-xl py-4 text-sm font-bold shadow-lg disabled:opacity-50">
        {loading ? "Placing your order..." : "Place Order"}
      </button>
      <p className="text-[10px] text-center text-[var(--muted)]">
        UPI payments are verified manually by Lado Organics. Your order is not marked paid until we confirm receipt.
      </p>
    </form>
  );
}
