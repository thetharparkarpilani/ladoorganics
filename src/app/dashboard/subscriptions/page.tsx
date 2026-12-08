"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

type EssentialsEnquiry = {
  id: string;
  product_interest: string;
  status?: "active" | "paused" | "skipped";
  cadence_days?: number | null;
  next_reminder_at?: string | null;
  created_at: string;
};

function getDetail(interest: string, label: string): string {
  const match = interest
    .split("|")
    .map((part) => part.trim())
    .find((part) => part.toLowerCase().startsWith(label.toLowerCase() + ":"));
  return match ? match.slice(label.length + 1).trim() : "";
}

export default function EssentialsClubHistoryPage() {
  const [enquiries, setEnquiries] = useState<EssentialsEnquiry[]>([]);
  const [loading, setLoading] = useState(true);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    fetch("/api/dashboard/essentials", { cache: "no-store" })
      .then(async (response) => {
        const result = await response.json();
        if (!response.ok) throw new Error(result.error || "Unable to load Essentials Club history.");
        setEnquiries(Array.isArray(result.enquiries) ? result.enquiries : []);
      })
      .catch((err) => setError(err instanceof Error ? err.message : "Unable to load Essentials Club history."))
      .finally(() => setLoading(false));
  }, []);

  const updatePlan = async (id: string, patch: { status?: "active" | "paused" | "skipped"; cadenceDays?: number }) => {
    setUpdatingId(id);
    setNotice("");
    try {
      const res = await fetch("/api/dashboard/essentials", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, ...patch }),
      });
      const data = await res.json();
      if (!res.ok || !data?.plan) throw new Error(data?.error || "Could not update preference.");
      setEnquiries((current) => current.map((item) => (item.id === id ? { ...item, ...data.plan } : item)));
      setNotice("Your repeat-delivery plan preference was updated cleanly.");
    } catch (err) {
      setNotice(err instanceof Error ? err.message : "Unable to update preference.");
    } finally {
      setUpdatingId(null);
    }
  };

  return (
    <section className="space-y-6">
      <div>
        <Link href="/dashboard" className="text-xs font-semibold text-[var(--terracotta)] hover:underline">← Back to My Journey</Link>
        <h1 className="mt-3 text-3xl font-serif font-bold text-[var(--mud)]">Essentials Club Plans</h1>
        <p className="mt-2 text-sm text-[var(--muted)]">Pause, skip a cycle, or adjust your preferred repeat-delivery cadence anytime.</p>
      </div>

      <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 text-sm leading-relaxed text-[var(--muted)]">
        These preferences help our Pilani team plan small-batch churns for your home without automatic charges or forced subscriptions.
      </div>

      {notice && (
        <p role="status" className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-xs font-semibold text-emerald-900">
          {notice}
        </p>
      )}

      {loading && (
        <div className="rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-10 text-center text-sm text-[var(--muted)]">Loading your enquiries...</div>
      )}

      {error && (
        <div role="alert" className="rounded-2xl border border-red-200 bg-red-50 p-5 text-sm text-red-800">
          {error}
          <div className="mt-3"><Link href="/login" className="font-semibold underline">Sign in again</Link></div>
        </div>
      )}

      {!loading && !error && enquiries.length === 0 && (
        <div className="rounded-3xl border border-dashed border-[var(--border)] bg-[var(--surface)] p-10 text-center">
          <h2 className="font-serif text-xl font-bold text-[var(--mud)]">No repeat-delivery enquiries yet</h2>
          <p className="mt-2 text-sm text-[var(--muted)]">When you register an interest in regular delivery, you can manage it right here.</p>
          <Link href="/essentials-club" className="primary-btn mt-6 inline-flex rounded-full px-6 py-3 text-sm font-bold">Explore Essentials Club</Link>
        </div>
      )}

      {!loading && !error && enquiries.length > 0 && (
        <div className="space-y-4">
          {enquiries.map((enquiry) => {
            const product = getDetail(enquiry.product_interest, "Product");
            const frequency = enquiry.cadence_days ? `Every ${enquiry.cadence_days} days` : getDetail(enquiry.product_interest, "Frequency");
            const quantity = getDetail(enquiry.product_interest, "Quantity");
            const status = enquiry.status || "active";
            const busy = updatingId === enquiry.id;

            return (
              <article key={enquiry.id} className="rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-5 sm:p-7">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="text-xs font-bold uppercase tracking-widest text-[var(--terracotta)]">Repeat-delivery plan</p>
                    <h2 className="mt-2 font-serif text-xl font-bold text-[var(--mud)]">{product || "Product preference"}</h2>
                  </div>
                  <span
                    className={`rounded-full border px-3 py-1 text-xs font-semibold capitalize ${
                      status === "paused"
                        ? "border-stone-300 bg-stone-100 text-stone-700"
                        : status === "skipped"
                          ? "border-amber-200 bg-amber-50 text-amber-800"
                          : "border-emerald-200 bg-emerald-50 text-emerald-900"
                    }`}
                  >
                    {status}
                  </span>
                </div>

                <dl className="mt-5 grid gap-4 text-sm sm:grid-cols-3">
                  <div><dt className="text-xs text-[var(--muted)]">Preferred cadence</dt><dd className="mt-1 font-semibold text-[var(--mud)]">{frequency || "Not specified"}</dd></div>
                  <div><dt className="text-xs text-[var(--muted)]">Quantity</dt><dd className="mt-1 font-semibold text-[var(--mud)]">{quantity || "1"}</dd></div>
                  <div><dt className="text-xs text-[var(--muted)]">Request date</dt><dd className="mt-1 font-semibold text-[var(--mud)]">{new Date(enquiry.created_at).toLocaleDateString("en-IN", { dateStyle: "medium" })}</dd></div>
                </dl>

                <div className="mt-5 flex flex-wrap items-center gap-2 border-t border-[var(--border)] pt-4 text-xs">
                  {status === "paused" ? (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void updatePlan(enquiry.id, { status: "active" })}
                      className="rounded-full bg-[#123320] px-4 py-2 font-bold text-[#fffaf0] disabled:opacity-50"
                    >
                      Resume Plan
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void updatePlan(enquiry.id, { status: "paused" })}
                      className="rounded-full border border-[var(--border)] px-4 py-2 font-semibold text-[var(--mud)] disabled:opacity-50"
                    >
                      Pause Plan
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void updatePlan(enquiry.id, { status: "skipped" })}
                    className="rounded-full border border-[var(--border)] px-4 py-2 font-semibold text-[var(--mud)] disabled:opacity-50"
                  >
                    Skip Next Cycle
                  </button>
                  <select
                    aria-label="Change delivery frequency"
                    disabled={busy}
                    value={enquiry.cadence_days || 30}
                    onChange={(e) => void updatePlan(enquiry.id, { status: "active", cadenceDays: Number(e.target.value) })}
                    className="rounded-full border border-[var(--border)] bg-white px-3 py-2 font-semibold text-[#123320]"
                  >
                    {[15, 30, 45, 60].map((d) => (
                      <option key={d} value={d}>Every {d} days</option>
                    ))}
                  </select>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
