"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import ShareButton, { buildShareTargetUrl } from "@/components/ShareButton";

type RewardEntry = {
  id: string;
  points: number;
  transaction_type: string;
  description: string | null;
  created_at: string;
};

type ReferralItem = {
  id: string;
  referralCode: string;
  referredLabel: string;
  status: string;
  pointsAwarded: number;
  createdAt: string;
};

type TierState = {
  label: string;
  nextTierLabel: string | null;
  pointsToNext: number;
  perks: string[];
};

type RewardCoupon = {
  code: string;
  title: string;
  rewardType: string;
  discountValue: number;
  minOrderInr: number;
  minTier: string;
  sampleItem: string | null;
  unlocked: boolean;
};

const transactionLabel = (value: string) =>
  value.replaceAll("_", " ").replace(/\b\w/g, (letter) => letter.toUpperCase());

export default function MyRewardsPage() {
  const [balance, setBalance] = useState(0);
  const [tier, setTier] = useState<TierState | null>(null);
  const [coupons, setCoupons] = useState<RewardCoupon[]>([]);
  const [entries, setEntries] = useState<RewardEntry[]>([]);
  const [referralCode, setReferralCode] = useState("");
  const [pointsPerReferral, setPointsPerReferral] = useState(100);
  const [referrals, setReferrals] = useState<ReferralItem[]>([]);
  const [copied, setCopied] = useState<"" | "code" | "link" | "coupon">("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    fetch("/api/dashboard/rewards", { cache: "no-store" })
      .then(async (response) => {
        const result = await response.json();
        if (!response.ok) throw new Error(result.error || "Unable to load your rewards.");
        setBalance(Number(result.balance) || 0);
        if (result.tier) setTier(result.tier as TierState);
        setCoupons(Array.isArray(result.coupons) ? (result.coupons as RewardCoupon[]) : []);
        setEntries(Array.isArray(result.entries) ? result.entries : []);
        setReferralCode(typeof result.referralCode === "string" ? result.referralCode : "");
        if (typeof result.pointsPerReferral === "number") {
          setPointsPerReferral(result.pointsPerReferral);
        }
        setReferrals(Array.isArray(result.referrals) ? result.referrals : []);
      })
      .catch((err) => setError(err instanceof Error ? err.message : "Unable to load your rewards."))
      .finally(() => setLoading(false));
  }, []);

  const referralUrl = referralCode ? buildShareTargetUrl({ path: "/", referralCode }) : "";

  const handleCopy = async (text: string, type: "code" | "link" | "coupon") => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(type);
      window.setTimeout(() => setCopied(""), 2200);
    } catch {
      window.prompt("Copy:", text);
    }
  };

  return (
    <section className="space-y-6">
      <div>
        <Link href="/dashboard" className="text-xs font-semibold text-[var(--terracotta)] hover:underline">
          ← Back to My Journey
        </Link>
        <h1 className="mt-3 text-3xl font-serif font-bold text-[var(--mud)]">
          Lado Rewards &amp; Referrals
        </h1>
        <p className="mt-2 text-sm text-[var(--muted)]">
          Your loyalty points, personal referral code, and rewards activity.
        </p>
      </div>

      {loading && (
        <div className="rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-10 text-center text-sm text-[var(--muted)]">
          Loading your rewards...
        </div>
      )}

      {error && (
        <div role="alert" className="rounded-2xl border border-red-200 bg-red-50 p-5 text-sm text-red-800">
          {error}
          <div className="mt-3">
            <Link href="/login" className="font-semibold underline">
              Sign in to unlock your rewards &amp; referral code
            </Link>
          </div>
        </div>
      )}

      {!loading && !error && (
        <>
          <div className="grid gap-5 lg:grid-cols-2">
            <div className="rounded-3xl bg-[#113124] p-7 sm:p-8 text-[#fef3c7] border border-[#d4af37]/35">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-bold uppercase tracking-widest text-[#e7c56b]">
                  Available points balance
                </p>
                {tier && (
                  <span className="rounded-full border border-[#e7c56b]/55 bg-[#e7c56b]/15 px-3 py-1 text-[10px] font-extrabold uppercase tracking-wider text-[#f8e296]">
                    {tier.label}
                  </span>
                )}
              </div>
              <p className="mt-3 font-serif text-5xl font-bold tabular-nums">
                {balance.toLocaleString("en-IN")}
              </p>
              <p className="mt-2 text-sm text-[#fde68a]/80">
                {tier && tier.nextTierLabel
                  ? `${tier.pointsToNext.toLocaleString("en-IN")} pts away from ${tier.nextTierLabel}.`
                  : "Highest Pilani Patron tier unlocked."}
              </p>
              {tier && tier.perks.length > 0 && (
                <ul className="mt-4 space-y-1 text-xs text-[#fef3c7]/80">
                  {tier.perks.map((perk) => (
                    <li key={perk}>✦ {perk}</li>
                  ))}
                </ul>
              )}
            </div>

            <div className="rounded-3xl border border-[#d4af37]/40 bg-[#0b251b] p-7 sm:p-8 text-[#f6efe2]">
              <p className="text-xs font-bold uppercase tracking-widest text-[#e7c56b]">
                Refer &amp; Earn ({pointsPerReferral} pts per confirmed order)
              </p>
              <p className="mt-2 text-xs text-[#f6efe2]/75">
                Share your referral code or link. When a friend places a verified order using your code, points are credited once the order is confirmed.
              </p>
              {referralCode && (
                <div className="mt-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#d4af37]/35 bg-black/20 px-4 py-3">
                    <div>
                      <span className="block text-[10px] font-bold uppercase tracking-widest text-[#e7c56b]">
                        Your code
                      </span>
                      <strong className="font-mono text-xl tracking-wider text-[#f4dfa2]">
                        {referralCode}
                      </strong>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleCopy(referralCode, "code")}
                      className="rounded-full bg-[#e7c56b] px-4 py-1.5 text-xs font-bold text-[#072217]"
                    >
                      {copied === "code" ? "Copied!" : "Copy Code"}
                    </button>
                  </div>

                  <p className="truncate rounded-xl border border-white/10 bg-black/15 px-3 py-2 text-xs text-[#f6efe2]/80">
                    {referralUrl}
                  </p>

                  <div className="flex flex-wrap items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => handleCopy(referralUrl, "link")}
                      className="rounded-full border border-[#d4af37]/45 px-4 py-2 text-xs font-bold text-[#f4dfa2] hover:bg-white/10"
                    >
                      {copied === "link" ? "Link Copied!" : "Copy Referral Link"}
                    </button>
                    <ShareButton
                      title="Lado Organics — Pure Organic Heritage from Pilani"
                      text={`Namaste! Explore Lado Organics from Pilani using my referral code ${referralCode}:`}
                      path="/"
                      referralCode={referralCode}
                      label="Share Referral Link"
                      variant="gold"
                    />
                  </div>
                </div>
              )}
            </div>
          </div>

          {coupons.length > 0 && (
            <div className="rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-5 sm:p-7">
              <h2 className="font-serif text-xl font-bold text-[var(--mud)]">
                Tier Reward Coupons
              </h2>
              <p className="mt-1 text-xs text-[var(--muted)]">
                Unlock exclusive farm savings and samples as your loyalty tier grows.
              </p>
              <div className="mt-4 grid gap-3 sm:grid-cols-3">
                {coupons.map((coupon) => (
                  <article
                    key={coupon.code}
                    className={`rounded-2xl border p-4 ${
                      coupon.unlocked
                        ? "border-[#e3c168] bg-[#fffdf7]"
                        : "border-[var(--border)] bg-[var(--bg)] opacity-75"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <strong className="font-mono text-sm text-[#123320]">{coupon.code}</strong>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${
                          coupon.unlocked
                            ? "bg-[#edf5ef] text-[#163a24]"
                            : "bg-stone-200 text-stone-700"
                        }`}
                      >
                        {coupon.unlocked ? "Unlocked" : `Requires ${coupon.minTier.replace("_", " ")}`}
                      </span>
                    </div>
                    <p className="mt-2 text-xs font-semibold text-[var(--mud)]">{coupon.title}</p>
                    <p className="mt-1 text-[11px] text-[var(--muted)]">
                      Min order ₹{coupon.minOrderInr.toLocaleString("en-IN")}
                    </p>
                    {coupon.unlocked && (
                      <button
                        type="button"
                        onClick={() => void handleCopy(coupon.code, "coupon")}
                        className="mt-3 rounded-full bg-[#163a24] px-3 py-1 text-[11px] font-bold text-[#fdf7e7]"
                      >
                        {copied === "coupon" ? "Copied!" : "Copy Coupon"}
                      </button>
                    )}
                  </article>
                ))}
              </div>
            </div>
          )}

          <div className="rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-5 sm:p-7">
            <h2 className="font-serif text-xl font-bold text-[var(--mud)]">
              Invited Friends &amp; Referrals
            </h2>
            {referrals.length === 0 ? (
              <div className="mt-4 rounded-2xl border border-dashed border-[var(--border)] bg-[var(--bg)] p-6 text-center">
                <p className="font-semibold text-[var(--mud)]">No referrals recorded yet</p>
                <p className="mt-1 text-sm text-[var(--muted)]">
                  Share your link above—referrals appear here as soon as a friend places an order with your code.
                </p>
              </div>
            ) : (
              <div className="mt-4 divide-y divide-[var(--border)]">
                {referrals.map((ref) => (
                  <article
                    key={ref.id}
                    className="flex flex-wrap items-center justify-between gap-3 py-3.5 first:pt-0 last:pb-0"
                  >
                    <div>
                      <p className="text-sm font-semibold text-[var(--mud)]">
                        {ref.referredLabel} &middot; Code {ref.referralCode}
                      </p>
                      <p className="mt-0.5 text-xs text-[var(--muted)]">
                        {new Date(ref.createdAt).toLocaleDateString("en-IN", { dateStyle: "medium" })}
                      </p>
                    </div>
                    <div className="text-right">
                      <span
                        className={`inline-block rounded-full px-3 py-1 text-[11px] font-bold uppercase ${
                          ref.status === "credited"
                            ? "bg-green-100 text-green-800"
                            : "bg-amber-100 text-amber-800"
                        }`}
                      >
                        {ref.status === "credited" ? `+${ref.pointsAwarded} pts credited` : "Pending confirmation"}
                      </span>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </div>

          <div className="rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-5 sm:p-7">
            <h2 className="font-serif text-xl font-bold text-[var(--mud)]">Rewards activity</h2>
            {entries.length === 0 ? (
              <div className="mt-5 rounded-2xl border border-dashed border-[var(--border)] bg-[var(--bg)] p-8 text-center">
                <p className="font-semibold text-[var(--mud)]">No rewards activity yet</p>
                <p className="mt-2 text-sm text-[var(--muted)]">
                  Your points history will appear here when rewards are added to your account.
                </p>
              </div>
            ) : (
              <div className="mt-5 divide-y divide-[var(--border)]">
                {entries.map((entry) => (
                  <article
                    key={entry.id}
                    className="flex flex-wrap items-center justify-between gap-3 py-4 first:pt-0 last:pb-0"
                  >
                    <div>
                      <p className="font-semibold text-sm text-[var(--mud)]">
                        {entry.description || transactionLabel(entry.transaction_type)}
                      </p>
                      <p className="mt-1 text-xs text-[var(--muted)]">
                        {transactionLabel(entry.transaction_type)} ·{" "}
                        {new Date(entry.created_at).toLocaleDateString("en-IN", {
                          dateStyle: "medium",
                        })}
                      </p>
                    </div>
                    <p
                      className={`font-bold tabular-nums ${
                        Number(entry.points) >= 0 ? "text-green-700" : "text-red-700"
                      }`}
                    >
                      {Number(entry.points) > 0 ? "+" : ""}
                      {Number(entry.points).toLocaleString("en-IN")} pts
                    </p>
                  </article>
                ))}
              </div>
            )}
          </div>
        </>
      )}
    </section>
  );
}
