"use client";
import React, { useState } from "react";
import Link from "next/link";
import { useCart } from "@/context/CartContext";
import ManualCheckout, { type OrderSuccessMeta } from "@/components/ManualCheckout";
import { GoogleCustomerReviewsOptIn } from "@/components/GoogleCustomerReviews";
type CompletedOrder = { orderNumber: string; method: "cash_on_delivery" | "manual_upi" | "razorpay"; total: number; meta?: OrderSuccessMeta };
export default function CheckoutPage() {
  const { items, cartTotal, updateQuantity, removeItem, clearCart } = useCart();
  const [completed, setCompleted] = useState<CompletedOrder | null>(null);
  const finishOrder = (orderNumber: string, method: CompletedOrder["method"], total: number, meta?: OrderSuccessMeta) => { setCompleted({ orderNumber, method, total, meta }); clearCart(); };
  const whatsapp = (process.env.NEXT_PUBLIC_WHATSAPP_NUMBER || "").replace(/\D/g, "");
  const upiId = process.env.NEXT_PUBLIC_UPI_ID || "";
  const upiLink = completed && upiId
    ? `upi://pay?pa=${encodeURIComponent(upiId)}&pn=${encodeURIComponent("Lado Organics")}&am=${completed.total}&cu=INR&tn=${encodeURIComponent(completed.orderNumber)}`
    : "";
  const waHref = completed && whatsapp
    ? `https://wa.me/${whatsapp}?text=${encodeURIComponent(`Namaste Lado Organics, I have placed order ${completed.orderNumber} for ₹${completed.total.toLocaleString("en-IN")}. Please confirm my order.`)}`
    : "";
  return (
    <main className="checkout-page min-h-screen px-4 py-10 sm:px-6 sm:py-14">
      <div className="mx-auto max-w-6xl">
        <Link href="/store" className="text-xs font-bold uppercase tracking-widest text-[#123320] hover:underline">← Continue shopping</Link>
        <header className="lado-heritage-hero mb-10 mt-5 px-6 py-8 sm:px-10">
          <div className="relative z-10">
            <span className="lado-pilani-seal">LADO ORGANICS · PILANI ORDER REQUEST</span>
            <h1 className="mt-4 font-serif text-4xl font-bold text-[#fffaf0] sm:text-5xl">{completed ? "Order received" : "Your checkout"}</h1>
            <p className="mt-3 max-w-2xl text-sm leading-7 text-[#faf4e6]/85">{completed ? "Your order has been recorded. Our Pilani team will confirm fulfilment and payment details." : "Review your selection and share delivery details. The server verifies current prices and stock when your order is placed."}</p>
          </div>
        </header>
        {completed ? (
          <section className="lado-heritage-card checkout-confirmation"><span className="checkout-confirmation-mark">✓</span><p className="store-eyebrow">THANK YOU FOR CHOOSING LADO</p><h2 className="mt-3 font-serif text-3xl font-bold text-[#123320]">Your order is recorded</h2>{completed.meta?.googleReviewsEligible && completed.meta.customerEmail && /^\d{4}-\d{2}-\d{2}$/.test(completed.meta.estimatedDeliveryDate) && (<div className="mx-auto mt-4 max-w-md"><GoogleCustomerReviewsOptIn orderId={completed.orderNumber} email={completed.meta.customerEmail} estimatedDeliveryDate={completed.meta.estimatedDeliveryDate} /></div>)}<p className="mt-3 text-sm text-[var(--muted)]">Order reference</p><strong className="mt-1 block font-mono text-lg text-[#123320]">{completed.orderNumber}</strong>{completed.meta && completed.meta.discountInr > 0 && completed.meta.couponCode && (<p className="mt-2 text-xs font-semibold text-emerald-800">Coupon {completed.meta.couponCode} saved ₹{completed.meta.discountInr.toLocaleString("en-IN")}.</p>)}<p className="mt-3 font-semibold text-[#164028]">₹{completed.total.toLocaleString("en-IN")}</p>{completed.meta && /^\d{4}-\d{2}-\d{2}$/.test(completed.meta.estimatedDeliveryDate) && (<p className="mt-1 text-xs text-[var(--muted)]">Estimated delivery: {new Date(completed.meta.estimatedDeliveryDate + "T00:00:00Z").toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" })}</p>)}<p className="mt-3 text-sm text-[var(--muted)]">{completed.method === "cash_on_delivery" ? "Cash on Delivery selected." : completed.method === "razorpay" ? "Online payment via Razorpay recorded. Our team will confirm dispatch shortly." : "Manual UPI selected. Payment will be verified by the Lado team."}</p><div className="mt-6 flex flex-wrap items-center justify-center gap-3">{completed.method === "manual_upi" && upiLink && (<a href={upiLink} className="inline-flex rounded-full bg-[#164028] px-6 py-3 text-sm font-bold text-white">Pay ₹{completed.total.toLocaleString("en-IN")} via UPI</a>)}{waHref && (<a href={waHref} target="_blank" rel="noopener noreferrer" className="inline-flex rounded-full bg-green-700 px-6 py-3 text-sm font-bold text-white">Confirm on WhatsApp</a>)}<Link href="/dashboard/orders" className="lado-emerald-btn">View order history</Link><Link href="/store" className="inline-flex rounded-full border border-[#c9a66b]/55 px-6 py-3 text-sm font-bold text-[#123320]">Continue shopping</Link></div></section>
        ) : items.length === 0 ? (
          <section className="lado-heritage-card checkout-empty"><span aria-hidden="true" className="text-5xl text-[#b88937]">◇</span><h2 className="mt-4 font-serif text-2xl font-bold text-[#123320]">Your bag is waiting</h2><p className="mt-2 text-sm text-[var(--muted)]">Add something from the Lado Organics collection to begin checkout.</p><Link href="/store" className="lado-emerald-btn mt-6">Explore the store</Link></section>
        ) : (
          <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(340px,.85fr)]">
            <section className="lado-heritage-card checkout-panel"><div className="mb-5 flex items-center justify-between gap-3"><h2 className="font-serif text-2xl font-bold text-[#123320]">Your selection</h2><span className="text-xs text-[var(--muted)]">{items.length} {items.length === 1 ? "line item" : "line items"}</span></div>
              <div className="space-y-4">{items.map(item => <article key={item.variantId} className="checkout-line"><div className="min-w-0 flex-1"><h3 className="font-serif text-lg font-bold text-[#123320]">{item.title}</h3><p className="mt-1 text-xs text-[var(--muted)]">SKU · {item.sku}</p><div className="mt-3 flex items-center gap-3"><div className="product-quantity-control"><button type="button" aria-label={"Decrease " + item.title} onClick={() => updateQuantity(item.variantId, -1)}>−</button><span>{item.quantity}</span><button type="button" aria-label={"Increase " + item.title} onClick={() => updateQuantity(item.variantId, 1)} disabled={item.quantity >= item.maxStock}>+</button></div><button type="button" onClick={() => removeItem(item.variantId)} className="text-xs font-bold text-[var(--terracotta)] hover:underline">Remove</button></div></div><strong className="shrink-0 text-right font-serif text-lg text-[#164028]">₹{(item.priceInr * item.quantity).toLocaleString("en-IN")}</strong></article>)}</div>
              <div className="mt-6 flex items-center justify-between border-t border-[#c9a66b]/30 pt-5"><span className="text-sm text-[var(--muted)]">Estimated subtotal</span><strong className="font-serif text-2xl text-[#123320]">₹{cartTotal.toLocaleString("en-IN")}</strong></div><p className="mt-3 text-xs leading-6 text-[var(--muted)]">Delivery charges, final price and availability are confirmed by the server before the order is accepted.</p>
            </section>
            <section className="lado-heritage-card checkout-panel"><h2 className="mb-5 font-serif text-2xl font-bold text-[#123320]">Delivery &amp; payment</h2><ManualCheckout items={items.map(item => ({ sku: item.sku, quantity: item.quantity }))} subtotalInr={cartTotal} onSuccess={finishOrder} /></section>
          </div>
        )}
      </div>
    </main>
  );
}
