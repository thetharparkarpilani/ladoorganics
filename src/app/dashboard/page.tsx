"use client";

import WebPushOptInCard from "@/components/WebPushOptInCard";

import React, { useEffect, useState } from "react";
import Link from "next/link";

interface DashboardOrder {
  id: string | number;
  order_number: string;
  status: string;
  total_inr: number | string;
}

interface DashboardData {
  profile?: { name?: string | null } | null;
  orders?: DashboardOrder[];
}

const dashboardLinks = [
  {
    title: "Order History",
    description: "View your purchases and delivery details.",
    href: "/dashboard/orders",
    label: "View orders",
  },
  {
    title: "My Reviews",
    description: "See the product feedback you have submitted.",
    href: "/dashboard/reviews",
    label: "View reviews",
  },
  {
    title: "Lado Rewards & Referrals",
    description: "Share your referral code, earn points, and check activity.",
    href: "/dashboard/rewards",
    label: "View rewards & code",
  },
  {
    title: "Essentials Club",
    description: "Review your repeat-delivery enquiries. These are not paid subscriptions.",
    href: "/dashboard/subscriptions",
    label: "View enquiries",
  },
  {
    title: "Bhunga Stays",
    description: "Track your farm stay requests and their confirmation status.",
    href: "/dashboard/stays",
    label: "View stay requests",
  },
  {
    title: "Gau Seva",
    description: "Follow your calf sponsorship enquiries and updates.",
    href: "/dashboard/sponsorships",
    label: "View sponsorships",
  },
  {
    title: "Customer Support",
    description: "Send a private request and get help from the Lado team.",
    href: "/dashboard/support",
    label: "Get help",
  },
  {
    title: "My Profile",
    description: "Manage the details saved to your account.",
    href: "/dashboard/profile",
    label: "Edit profile",
  },
];

export default function DashboardPage() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [isRestrictedNotice, setIsRestrictedNotice] = useState(false);

  useEffect(() => {
    let active = true;
    const params = new URLSearchParams(window.location.search);
    const restricted = params.get("restricted") === "true";

    fetch("/api/dashboard/customer", { cache: "no-store" })
      .then(async (res) => {
        if (active) setIsRestrictedNotice(restricted);
        const json = await res.json();
        if (!res.ok) {
          throw new Error(json.error || "Please log in to view your journey.");
        }
        if (active) setData(json as DashboardData);
      })
      .catch((err) => {
        if (active) {
          setIsRestrictedNotice(restricted);
          setError(err instanceof Error ? err.message : "Unable to load your account.");
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  if (loading) {
    return (
      <div
        data-auth-required="true"
        className="mx-auto flex h-64 max-w-xl items-center justify-center rounded-3xl border border-[#e3c168]/45 bg-[#fffdf7] text-sm font-medium text-[#123320] shadow-sm"
      >
        Checking your Lado Organics session...
      </div>
    );
  }

  if (error) {
    return (
      <div
        data-auth-required="true"
        className="mx-auto max-w-xl rounded-3xl border border-[#e3c168]/60 bg-gradient-to-br from-[#0f2c1b] via-[#174129] to-[#11311e] p-8 sm:p-10 text-center text-[#fffaf0] shadow-xl"
      >
        <span className="inline-flex items-center rounded-full border border-[#e9c76b]/45 bg-[#e9c76b]/12 px-4 py-1 text-[10px] font-extrabold uppercase tracking-[0.22em] text-[#f8e296]">
          {isRestrictedNotice ? "Members-Only Community Garden" : "Lado Organics Member Account"}
        </span>
        <h1 className="mt-4 font-serif text-3xl font-bold text-[#fffaf0]">
          {isRestrictedNotice
            ? "Sign in to enter Lado Community"
            : "Sign in to your Lado Account"}
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-[#faf4e6]/85">
          {isRestrictedNotice
            ? "The Lado Organics Community is for signed-in Lado households. Sign in with your Google account or email to share recipes, kitchen photos, and farm conversations."
            : error}
        </p>
        <div className="mt-7 flex flex-wrap justify-center gap-3">
          <Link
            href="/login"
            className="lado-gold-btn"
          >
            Sign in with Google ↗
          </Link>
          <Link
            href="/"
            className="inline-flex items-center rounded-full border border-white/30 px-6 py-2.5 text-sm font-bold text-[#faf4e6] transition hover:border-[#e9c76b]"
          >
            Return Home
          </Link>
        </div>
      </div>
    );
  }

  const orders = data?.orders || [];

  return (
    <div className="dashboard-page space-y-8">
      {isRestrictedNotice && (
        <div className="rounded-3xl border border-[#e3c168] bg-[#fffbeb] p-5 text-sm text-[#5f3e0d] shadow-sm">
          <strong className="font-bold">Refresh your session:</strong> Please sign out and sign back in to unlock access to{" "}
          <Link href="/community" className="font-bold underline">Lado Community</Link>.
        </div>
      )}
      <section className="dashboard-welcome relative overflow-hidden rounded-3xl bg-[#2b180c] p-8 text-[#fef3c7] shadow-xl sm:p-10">
        <div className="relative z-10">
          <span className="mb-2 block text-xs uppercase tracking-widest text-[#fbbf24]">
            Lado Organics · My Account
          </span>
          <h1 className="mb-3 font-serif text-3xl font-bold sm:text-4xl">
            Namaste, {data?.profile?.name || "Customer"}
          </h1>
          <p className="max-w-lg text-sm leading-relaxed text-[#fde68a]/80">
            Welcome to your Lado Organics account. Keep track of your orders,
            product reviews, rewards and profile details from one place.
          </p>
        </div>
        <span aria-hidden="true" className="absolute -bottom-10 -right-4 text-[150px] opacity-[0.07]">✿</span>
      </section>

      <section className="dashboard-shortcuts" aria-labelledby="account-shortcuts-heading">
        <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 id="account-shortcuts-heading" className="font-serif text-2xl font-bold text-[var(--mud)]">
              Your Account
            </h2>
            <p className="mt-1 text-sm text-[var(--muted)]">Quick access to your customer account.</p>
          </div>
          <span className="rounded-full border border-[var(--border)] px-3 py-1 text-xs text-[var(--muted)]">
            {orders.length} recent {orders.length === 1 ? "order" : "orders"}
          </span>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          {dashboardLinks.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="dashboard-shortcut group rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 transition hover:-translate-y-0.5 hover:border-[var(--terracotta)] hover:shadow-md"
            >
              <div className="flex items-start justify-between gap-3">
                <h3 className="font-serif text-lg font-bold text-[var(--mud)]">{item.title}</h3>
                <span aria-hidden="true" className="text-lg text-[var(--terracotta)] transition group-hover:translate-x-1">→</span>
              </div>
              <p className="mt-2 text-sm text-[var(--muted)]">{item.description}</p>
              <span className="mt-4 inline-block text-xs font-bold text-[var(--terracotta)]">{item.label}</span>
            </Link>
          ))}
        </div>
      </section>

      <section className="dashboard-orders rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-6 sm:p-8">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-serif text-xl font-bold text-[var(--mud)]">Recent Orders</h2>
            <p className="mt-1 text-sm text-[var(--muted)]">Your latest purchases linked to this account.</p>
          </div>
          <Link href="/dashboard/orders" className="text-xs font-bold text-[var(--terracotta)] hover:underline">
            View all orders
          </Link>
        </div>

        {orders.length > 0 ? (
          <div className="space-y-3">
            {orders.slice(0, 5).map((order) => (
              <article
                key={order.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--border)] bg-[var(--bg)] p-4"
              >
                <div>
                  <p className="font-mono text-xs font-bold text-[var(--mud)]">#{order.order_number}</p>
                  <p className="mt-1 text-xs capitalize text-[var(--muted)]">
                    {(order.status || "processing").replaceAll("_", " ")}
                  </p>
                </div>
                <p className="font-bold text-[var(--terracotta)]">
                  ₹{Number(order.total_inr || 0).toLocaleString("en-IN")}
                </p>
              </article>
            ))}
          </div>
        ) : (
          <div className="rounded-2xl border border-dashed border-[var(--border)] bg-[var(--bg)] p-8 text-center">
            <h3 className="font-serif text-lg font-bold text-[var(--mud)]">No orders yet</h3>
            <p className="mt-2 text-sm text-[var(--muted)]">
              Orders placed using this Google account email will appear here.
            </p>
            <Link href="/store" className="primary-btn mt-5 inline-flex rounded-full px-6 py-3 text-sm font-bold">
              Explore products
            </Link>
          </div>
        )}
      </section>
      <WebPushOptInCard />
    </div>
  );
}
