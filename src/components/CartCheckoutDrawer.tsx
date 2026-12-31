"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import { useCart } from "@/context/CartContext";
import ManualCheckout, { type OrderSuccessMeta } from "@/components/ManualCheckout";
import { GoogleCustomerReviewsOptIn } from "@/components/GoogleCustomerReviews";
import ShareButton from "@/components/ShareButton";
import { trackBeginCheckout } from "@/lib/analytics";

export default function CartCheckoutDrawer() {
  const { items, isDrawerOpen, setDrawerOpen, updateQuantity, removeItem, cartTotal, clearCart } = useCart();
  const [completedOrder, setCompletedOrder] = useState("");
  const [completedMethod, setCompletedMethod] = useState<"cash_on_delivery" | "manual_upi" | "razorpay">("cash_on_delivery");
  const [completedTotal, setCompletedTotal] = useState(0);
  const [completedMeta, setCompletedMeta] = useState<OrderSuccessMeta | null>(null);
  const dialogRef = useRef<HTMLElement>(null);
  const wasOpenRef = useRef(false);

  const finishOrder = (orderNumber: string, method: "cash_on_delivery" | "manual_upi" | "razorpay", totalInr: number, meta?: OrderSuccessMeta) => {
    setCompletedOrder(orderNumber);
    setCompletedMethod(method);
    setCompletedTotal(totalInr);
    setCompletedMeta(meta || null);
    clearCart();
  };

  const closeDrawer = () => {
    setDrawerOpen(false);
    setCompletedOrder("");
    setCompletedMeta(null);
  };

  useEffect(() => {
    if (isDrawerOpen && !wasOpenRef.current && items.length > 0) {
      trackBeginCheckout(
        items.map((item) => ({
          item_id: item.sku,
          item_name: item.title,
          price: item.priceInr,
          quantity: item.quantity,
        })),
        cartTotal
      );
    }
    wasOpenRef.current = isDrawerOpen;
  }, [isDrawerOpen, items, cartTotal]);

  useEffect(() => {
    if (!isDrawerOpen) return;
    const previousOverflow = document.body.style.overflow;
    const previouslyFocused = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    document.body.style.overflow = "hidden";

    const getFocusable = () => Array.from(
      dialogRef.current?.querySelectorAll<HTMLElement>(
        'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
      ) || []
    ).filter(element => element.getAttribute("aria-hidden") !== "true");

    requestAnimationFrame(() => {
      const focusable = getFocusable();
      (focusable[0] || dialogRef.current)?.focus();
    });

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        setDrawerOpen(false);
        setCompletedOrder("");
        return;
      }
      if (event.key !== "Tab") return;
      const focusable = getFocusable();
      if (!focusable.length) {
        event.preventDefault();
        dialogRef.current?.focus();
        return;
      }
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleKeyDown);
      previouslyFocused?.focus();
    };
  }, [isDrawerOpen, setDrawerOpen]);

  const whatsappNumber = (process.env.NEXT_PUBLIC_WHATSAPP_NUMBER || "").replace(/\D/g, "");
  const upiId = process.env.NEXT_PUBLIC_UPI_ID || "";
  const upiLink = upiId
    ? `upi://pay?pa=${encodeURIComponent(upiId)}&pn=${encodeURIComponent("Lado Organics")}&am=${completedTotal}&cu=INR&tn=${encodeURIComponent(completedOrder)}`
    : "";
  const whatsappText = encodeURIComponent(
    `Namaste Lado Organics, I have placed order ${completedOrder}. Please confirm my order.` +
    (completedMethod === "manual_upi" ? " Please share your UPI payment details." : completedMethod === "razorpay" ? " I selected Online Gateway." : " I selected Cash on Delivery.")
  );

  return (
    <AnimatePresence>
      {isDrawerOpen && (
        <div className="fixed inset-0 z-[10050] flex justify-end text-[#123320]">
          <motion.button
            type="button"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.22 }}
            aria-label="Close shopping bag"
            className="absolute inset-0 bg-black/60 backdrop-blur-sm"
            onClick={closeDrawer}
          />
          <motion.section
            initial={{ x: "100%" }}
            animate={{ x: 0 }}
            exit={{ x: "100%" }}
            transition={{ type: "spring", stiffness: 320, damping: 32 }}
            ref={dialogRef}
            tabIndex={-1}
            role="dialog"
            aria-modal="true"
            aria-labelledby="lado-cart-drawer-title"
            className="relative flex h-[100dvh] min-h-0 w-full max-w-md flex-col overflow-hidden border-l border-[#d7ccb0] bg-[#fffdf7] text-[#123320] shadow-2xl"
          >
        <div className="flex shrink-0 items-center justify-between border-b border-[#d7ccb0] bg-[#f8f3e6] p-5 sm:p-6 text-[#123320]">
          <h2 id="lado-cart-drawer-title" className="text-2xl font-serif font-bold text-[#123320]">Your Lado Bag</h2>
          <button onClick={closeDrawer} className="rounded-lg border border-[#c9a66b] bg-white px-3 py-1.5 text-[10px] font-bold uppercase tracking-widest text-[#123320] hover:bg-[#faf4e6]">Close</button>
        </div>

        {completedOrder ? (
          <div className="min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain p-5 sm:p-6 [-webkit-overflow-scrolling:touch]">
            <div className="rounded-2xl border border-green-200 bg-green-50 p-6 text-green-900">
              <h3 className="text-xl font-serif font-bold">Thank you! Your order is placed.</h3>
              {completedMeta?.googleReviewsEligible && completedMeta.customerEmail && /^\d{4}-\d{2}-\d{2}$/.test(completedMeta.estimatedDeliveryDate) && (
                <div className="mt-3">
                  <GoogleCustomerReviewsOptIn orderId={completedOrder} email={completedMeta.customerEmail} estimatedDeliveryDate={completedMeta.estimatedDeliveryDate} />
                </div>
              )}
              <p className="mt-3 text-xs">Order number</p>
              <p className="font-mono font-bold">{completedOrder}</p>
              {completedMeta && completedMeta.discountInr > 0 && completedMeta.couponCode && (
                <p className="mt-2 text-xs font-semibold text-emerald-800">
                  Coupon {completedMeta.couponCode} saved ₹{completedMeta.discountInr.toLocaleString("en-IN")}.
                </p>
              )}
              <p className="mt-2 text-sm font-semibold">Order total: ₹{completedTotal.toLocaleString("en-IN")}</p>
              {completedMeta && /^\d{4}-\d{2}-\d{2}$/.test(completedMeta.estimatedDeliveryDate) && (
                <p className="mt-1 text-xs text-emerald-900">
                  Estimated delivery: {new Date(completedMeta.estimatedDeliveryDate + "T00:00:00Z").toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" })}
                </p>
              )}
              <p className="mt-3 text-sm">
                {completedMethod === "cash_on_delivery"
                  ? "Your order is recorded. Please pay when it is delivered."
                  : completedMethod === "razorpay"
                    ? "Payment received and verified via Razorpay. Our Pilani team will prepare your order shortly."
                    : "Your order is recorded. Contact us on WhatsApp to receive UPI payment instructions."}
              </p>
              {completedMethod === "manual_upi" && upiLink && (
                <a href={upiLink} className="mt-5 mr-2 inline-flex rounded-full bg-[var(--accent-forest)] px-5 py-3 text-sm font-bold text-white">Pay ₹{completedTotal.toLocaleString("en-IN")} using UPI</a>
              )}
              {whatsappNumber ? (
                <a href={`https://wa.me/${whatsappNumber}?text=${whatsappText}`} target="_blank" rel="noopener noreferrer" className="mt-5 inline-flex rounded-full bg-green-700 px-5 py-3 text-sm font-bold text-white">
                  {completedMethod === "manual_upi" ? "Get UPI details on WhatsApp" : "Confirm order on WhatsApp"}
                </a>
              ) : (
                <p className="mt-5 text-sm">Your order is recorded. Please use the <Link href="/contact" className="font-semibold underline">Contact page</Link> to reach our team.</p>
              )}
              <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                <ShareButton
                  title="Just ordered from Lado Organics, Pilani!"
                  text="Explore pure Bilona ghee & organic farm essentials from Lado Organics in Pilani:"
                  path="/"
                  label="Share with Friends"
                  variant="light"
                  compact
                />
                <Link href="/dashboard/orders" onClick={closeDrawer} className="text-xs font-semibold underline">
                  View Order History (sign in required)
                </Link>
              </div>
            </div>
            <button onClick={closeDrawer} className="text-xs font-bold uppercase tracking-widest text-[var(--accent-forest)] hover:underline">Continue shopping</button>
          </div>
        ) : (
          <>
            <div className="min-h-0 flex-1 space-y-6 overflow-y-auto overscroll-contain p-5 sm:p-6 [-webkit-overflow-scrolling:touch]">
              {items.length === 0 ? (
                <div className="py-20 text-center">
                  <svg viewBox="0 0 24 24" className="mx-auto mb-4 h-10 w-10 stroke-[#b88937] fill-none opacity-75" strokeWidth="1.6" aria-hidden="true">
                    <path d="M6 8h12l-1 12H7L6 8z" /><path d="M9 8V6a3 3 0 0 1 6 0v2" />
                  </svg>
                  <p className="text-sm text-[#515e52]">Your bag is currently empty.</p>
                  <Link href="/store" onClick={closeDrawer} className="mt-6 inline-flex text-xs font-bold uppercase tracking-widest text-[#164028] hover:underline">Explore the Store</Link>
                </div>
              ) : items.map(item => (
                <div key={item.variantId} className="flex gap-4 border-b border-[#e4dbc5] pb-6">
                  <div className="flex-1">
                    <h4 className="mb-1 font-serif font-bold text-[#123320]">{item.title}</h4>
                    <p className="mb-4 text-[10px] uppercase tracking-widest text-[#515e52]">SKU: {item.sku}</p>
                    <div className="flex items-center gap-4">
                      <div className="flex items-center rounded-lg border border-[#c9a66b]/60 bg-[#f8f3e6] text-[#123320]">
                        <button type="button" onClick={() => updateQuantity(item.variantId, -1)} disabled={item.quantity <= 1} aria-label={"Decrease quantity of " + item.title} className="px-3 py-1 font-bold text-[#123320] disabled:cursor-not-allowed disabled:opacity-40">−</button>
                        <span className="px-3 text-sm font-bold text-[#123320]">{item.quantity}</span>
                        <button type="button" onClick={() => updateQuantity(item.variantId, 1)} disabled={item.quantity >= item.maxStock} aria-label={"Increase quantity of " + item.title} className="px-3 py-1 font-bold text-[#123320] disabled:cursor-not-allowed disabled:opacity-40">+</button>
                      </div>
                      <button type="button" onClick={() => removeItem(item.variantId)} aria-label={"Remove " + item.title} className="text-xs font-bold text-[#a75334] hover:underline">Remove</button>
                    </div>
                  </div>
                  <div className="text-right font-serif text-lg font-bold text-[#123320]">₹{(item.priceInr * item.quantity).toLocaleString("en-IN")}</div>
                </div>
              ))}
            </div>
            {items.length > 0 && (
              <div className="max-h-[58dvh] shrink-0 overflow-y-auto overscroll-contain border-t border-[#d7ccb0] bg-[#f8f3e6] p-4 pb-[max(1rem,env(safe-area-inset-bottom))] text-[#123320] shadow-[0_-10px_20px_rgba(0,0,0,0.03)] sm:max-h-[52dvh] sm:p-6 [-webkit-overflow-scrolling:touch]">
                <div className="mb-2 flex justify-between text-sm">
                  <span className="text-[#515e52]">Estimated subtotal</span>
                  <span className="font-bold text-[#123320]">₹{cartTotal.toLocaleString("en-IN")}</span>
                </div>
                <p className="mb-4 text-[10px] text-[#515e52]">Final item prices and tier coupons are verified securely when you place your order. Delivery charges, if applicable, will be confirmed before dispatch.</p>
                <Link href="/checkout" onClick={closeDrawer} className="mb-3 flex w-full items-center justify-center rounded-full border border-[#164028] bg-white px-5 py-3 text-xs font-bold text-[#164028] hover:bg-[#edf5ef]">Open full-page checkout →</Link>
                <ManualCheckout items={items.map(item => ({ sku: item.sku, quantity: item.quantity }))} subtotalInr={cartTotal} onSuccess={finishOrder} />
                <p className="mt-5 text-center text-[10px] leading-relaxed text-[#515e52]">
                  By proceeding, you agree to our <Link href="/policies/terms" className="underline text-[#123320]">Terms</Link> and <Link href="/policies/refunds" className="underline text-[#123320]">Policy</Link>.
                </p>
              </div>
            )}
          </>
        )}
          </motion.section>
        </div>
      )}
    </AnimatePresence>
  );
}
