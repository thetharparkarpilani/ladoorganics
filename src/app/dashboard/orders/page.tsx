"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useCart } from "@/context/CartContext";
import type { ProductDTO } from "@/types/domain";

type OrderItem = {
  id: string;
  item_title: string;
  quantity: number;
  unit_price_inr: number;
  variant_sku: string;
};

type CustomerOrder = {
  id: string;
  order_number: string;
  status: string;
  payment_method?: string;
  payment_status?: string;
  subtotal_inr: number;
  discount_inr?: number;
  coupon_code?: string | null;
  gift_note?: string | null;
  total_inr: number;
  shipping_summary: string;
  created_at: string;
  items: OrderItem[];
};

const statusLabel = (status: string) =>
  status.replaceAll("_", " ").replace(/\b\w/g, (letter) => letter.toUpperCase());

const TIMELINE_STEPS = [
  { key: "placed", label: "Order Placed" },
  { key: "confirmed", label: "Confirmed" },
  { key: "packed", label: "Churned & Packed" },
  { key: "dispatched", label: "Dispatched" },
] as const;

function stepIndexForStatus(status: string): number {
  const s = (status || "").toLowerCase();
  if (s === "delivered" || s === "shipped") return 3;
  if (s === "processing") return 2;
  if (s === "paid") return 1;
  if (s === "cancelled" || s === "refunded") return -1;
  return 0;
}

export default function OrderHistoryPage() {
  const [orders, setOrders] = useState<CustomerOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [reorderingOrderId, setReorderingOrderId] = useState<string | null>(null);
  const [reorderNotice, setReorderNotice] = useState<{ orderId: string; message: string } | null>(null);
  const [receiptOrder, setReceiptOrder] = useState<CustomerOrder | null>(null);
  const { addToCart } = useCart();

  useEffect(() => {
    let active = true;
    fetch("/api/dashboard/orders", { cache: "no-store" })
      .then(async (response) => {
        const result = await response.json();
        if (!response.ok) throw new Error(result.error || "Unable to load your orders.");
        if (active) setOrders(Array.isArray(result.orders) ? result.orders : []);
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : "Unable to load your orders.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, []);

  const reorder = async (order: CustomerOrder) => {
    setReorderingOrderId(order.id);
    setReorderNotice(null);
    try {
      const response = await fetch("/api/catalog", { cache: "no-store" });
      if (!response.ok) throw new Error("The live catalogue is unavailable. Please try again later.");
      const data = await response.json() as { catalog?: ProductDTO[] };
      const catalog = Array.isArray(data.catalog) ? data.catalog : [];
      let added = 0;
      const unavailable: string[] = [];

      for (const item of order.items || []) {
        const product = catalog.find((entry) => entry.variants.some((variant) => variant.sku === item.variant_sku));
        const variant = product?.variants.find((entry) => entry.sku === item.variant_sku);
        const stock = Number(variant?.stockQty || 0);
        if (!product || !variant || stock < 1) {
          unavailable.push(item.item_title);
          continue;
        }
        addToCart({
          variantId: variant.id,
          sku: variant.sku,
          title: product.nameEn + " — " + variant.label,
          priceInr: Number(variant.priceInr),
          quantity: Math.min(Math.max(1, Number(item.quantity) || 1), stock),
          maxStock: stock,
        });
        added += 1;
      }

      const message = added > 0
        ? unavailable.length > 0
          ? `${added} item(s) added using current prices. ${unavailable.length} item(s) are no longer available: ${unavailable.join(", ")}.`
          : `${added} item(s) added using current catalogue prices and stock.`
        : "None of the items in this order are currently available in the live catalogue.";
      setReorderNotice({ orderId: order.id, message });
    } catch (err) {
      setReorderNotice({
        orderId: order.id,
        message: err instanceof Error ? err.message : "Unable to repeat this order right now.",
      });
    } finally {
      setReorderingOrderId(null);
    }
  };

  return (
    <section className="space-y-6">
      <div>
        <Link href="/dashboard" className="text-xs font-semibold text-[var(--terracotta)] hover:underline">← Back to My Journey</Link>
        <h1 className="mt-3 text-3xl font-serif font-bold text-[var(--mud)]">Order History</h1>
        <p className="mt-2 text-sm text-[var(--muted)]">Track delivery progress, print receipts, and reorder in one click.</p>
      </div>

      {loading && (
        <div className="rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-10 text-center text-sm text-[var(--muted)]">
          Loading your orders...
        </div>
      )}

      {error && (
        <div role="alert" className="rounded-2xl border border-red-200 bg-red-50 p-5 text-sm text-red-800">
          {error}
          <div className="mt-3"><Link href="/login" className="font-semibold underline">Sign in again</Link></div>
        </div>
      )}

      {!loading && !error && orders.length === 0 && (
        <div className="rounded-3xl border border-dashed border-[var(--border)] bg-[var(--surface)] p-10 text-center">
          <h2 className="font-serif text-xl font-bold text-[var(--mud)]">No orders yet</h2>
          <p className="mt-2 text-sm text-[var(--muted)]">When you place an order using this account, it will appear here.</p>
          <Link href="/store" className="primary-btn mt-6 inline-flex rounded-full px-6 py-3 text-sm font-bold">Explore our products</Link>
        </div>
      )}

      {!loading && !error && orders.length > 0 && (
        <div className="space-y-5">
          {orders.map((order) => {
            const activeStep = stepIndexForStatus(order.status);
            return (
              <article key={order.id} className="rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-5 sm:p-7">
                <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[var(--border)] pb-4">
                  <div>
                    <p className="text-xs text-[var(--muted)]">Order number</p>
                    <h2 className="mt-1 font-mono text-base font-bold text-[var(--mud)]">#{order.order_number}</h2>
                    <p className="mt-1 text-xs text-[var(--muted)]">
                      {new Date(order.created_at).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })}
                    </p>
                  </div>
                  <span className="rounded-full border border-[var(--border)] bg-[var(--bg)] px-3 py-1 text-xs font-semibold capitalize text-[var(--mud)]">
                    {statusLabel(order.status)}
                  </span>
                </div>

                {/* 4-Stage Visual Order Timeline */}
                {activeStep >= 0 && (
                  <div className="mt-4 grid grid-cols-4 gap-2 rounded-2xl border border-[#e3d8be] bg-[#faf5e8] p-3 text-center">
                    {TIMELINE_STEPS.map((step, idx) => {
                      const done = idx <= activeStep;
                      return (
                        <div key={step.key} className="flex flex-col items-center gap-1">
                          <span
                            className={`flex h-6 w-6 items-center justify-center rounded-full text-[11px] font-bold ${
                              done ? "bg-[#123320] text-[#fffaf0]" : "bg-[#e2d8be] text-[#515e52]"
                            }`}
                          >
                            {done ? "✓" : idx + 1}
                          </span>
                          <span className={`text-[10px] font-semibold ${done ? "text-[#123320]" : "text-[#515e52]"}`}>
                            {step.label}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                )}

                <div className="mt-3 flex flex-wrap gap-2 text-xs">
                  {order.payment_method && (
                    <span className="rounded-full border border-[var(--border)] px-3 py-1 text-[var(--muted)]">
                      Payment: {order.payment_method === "cash_on_delivery" ? "Cash on Delivery" : order.payment_method === "razorpay" ? "Online Gateway" : "UPI (manual)"}
                    </span>
                  )}
                  {order.payment_status && (
                    <span className="rounded-full border border-[var(--border)] px-3 py-1 text-[var(--muted)]">
                      Payment status: {statusLabel(order.payment_status)}
                    </span>
                  )}
                  {order.coupon_code && Number(order.discount_inr || 0) > 0 && (
                    <span className="rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 font-semibold text-emerald-900">
                      Coupon {order.coupon_code} (−₹{Number(order.discount_inr).toLocaleString("en-IN")})
                    </span>
                  )}
                </div>

                <div className="space-y-3 py-4">
                  {(order.items || []).map((item) => (
                    <div key={item.id} className="flex flex-wrap justify-between gap-2 text-sm">
                      <div>
                        <p className="font-semibold text-[var(--mud)]">{item.item_title}</p>
                        <p className="text-xs text-[var(--muted)]">Qty: {item.quantity}{item.variant_sku ? ` · ${item.variant_sku}` : ""}</p>
                      </div>
                      <p className="font-medium text-[var(--mud)]">₹{(Number(item.unit_price_inr) * Number(item.quantity)).toLocaleString("en-IN")}</p>
                    </div>
                  ))}
                </div>

                {order.gift_note && (
                  <p className="rounded-xl bg-[#faf5e8] px-3 py-2 text-xs text-[#3b473a]">
                    <strong>Gift / Note:</strong> {order.gift_note}
                  </p>
                )}

                {order.shipping_summary && (
                  <p className="mt-3 border-t border-[var(--border)] pt-4 text-xs text-[var(--muted)]">
                    <span className="font-semibold">Delivery address: </span>{order.shipping_summary}
                  </p>
                )}

                <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border)] pt-4">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--muted)]">
                    <button
                      type="button"
                      onClick={() => setReceiptOrder(order)}
                      className="rounded-full border border-[var(--border)] px-4 py-2 font-semibold text-[var(--mud)] hover:border-[#123320]"
                    >
                      Print Receipt
                    </button>
                    <Link
                      href="/dashboard/support"
                      className="rounded-full border border-[var(--border)] px-4 py-2 font-semibold text-[var(--mud)] hover:border-[var(--terracotta)]"
                    >
                      Quality / Breakage Support →
                    </Link>
                    <button
                      type="button"
                      onClick={() => void reorder(order)}
                      disabled={reorderingOrderId !== null || !order.items?.length}
                      className="rounded-full bg-[var(--terracotta)] px-4 py-2 font-semibold text-white disabled:opacity-50"
                    >
                      {reorderingOrderId === order.id ? "Checking live stock…" : "Buy these items again"}
                    </button>
                  </div>
                  <p className="text-sm text-[var(--muted)]">
                    Order total <span className="ml-2 text-lg font-bold text-[var(--terracotta)]">₹{Number(order.total_inr).toLocaleString("en-IN")}</span>
                  </p>
                </div>

                {reorderNotice?.orderId === order.id && (
                  <p role="status" className="mt-3 rounded-xl border border-[var(--border)] bg-[var(--bg)] p-3 text-xs text-[var(--muted)]">
                    {reorderNotice.message}
                  </p>
                )}
              </article>
            );
          })}
        </div>
      )}

      {/* Printable Order Receipt Modal */}
      {receiptOrder && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Printable order receipt"
          className="fixed inset-0 z-[10060] flex items-center justify-center bg-black/60 p-4"
          onClick={() => setReceiptOrder(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg rounded-3xl border border-[#d7ccb0] bg-[#fffdf7] p-6 text-[#123320] shadow-2xl space-y-4 print:shadow-none print:border-0"
          >
            <div className="flex items-start justify-between border-b border-[#d7ccb0] pb-4">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#8a5e19]">Lado Organics · Pilani</p>
                <h2 className="mt-1 font-serif text-2xl font-bold">Order Receipt</h2>
                <p className="font-mono text-xs text-[#515e52]">#{receiptOrder.order_number}</p>
              </div>
              <button
                type="button"
                onClick={() => setReceiptOrder(null)}
                className="rounded-full border border-[#d7ccb0] px-3 py-1 text-xs font-bold print:hidden"
              >
                Close
              </button>
            </div>
            <p className="text-xs text-[#515e52]">
              Date: {new Date(receiptOrder.created_at).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })}
            </p>
            <div className="space-y-2 border-y border-[#eee5d0] py-3 text-sm">
              {(receiptOrder.items || []).map((item) => (
                <div key={item.id} className="flex justify-between gap-2">
                  <span>{item.item_title} × {item.quantity}</span>
                  <span className="font-semibold">₹{(Number(item.unit_price_inr) * Number(item.quantity)).toLocaleString("en-IN")}</span>
                </div>
              ))}
            </div>
            <div className="space-y-1 text-xs">
              <div className="flex justify-between">
                <span>Subtotal</span>
                <span>₹{Number(receiptOrder.subtotal_inr || receiptOrder.total_inr).toLocaleString("en-IN")}</span>
              </div>
              {Number(receiptOrder.discount_inr || 0) > 0 && (
                <div className="flex justify-between text-emerald-800 font-semibold">
                  <span>Coupon ({receiptOrder.coupon_code})</span>
                  <span>−₹{Number(receiptOrder.discount_inr).toLocaleString("en-IN")}</span>
                </div>
              )}
              <div className="flex justify-between border-t border-[#d7ccb0] pt-2 text-base font-bold">
                <span>Recorded Total</span>
                <span>₹{Number(receiptOrder.total_inr).toLocaleString("en-IN")}</span>
              </div>
            </div>
            <p className="text-[11px] text-[#515e52]">
              <strong>Delivery to:</strong> {receiptOrder.shipping_summary}
            </p>
            <div className="flex justify-end gap-2 pt-2 print:hidden">
              <button
                type="button"
                onClick={() => window.print()}
                className="rounded-full bg-[#123320] px-5 py-2.5 text-xs font-bold text-[#fffaf0]"
              >
                Print / Save PDF
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
