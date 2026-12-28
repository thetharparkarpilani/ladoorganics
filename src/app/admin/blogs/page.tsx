"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import AdminBlogStudio from "@/components/AdminBlogStudio";
import { getAdminClientToken } from "@/lib/admin-client";

export default function AdminBlogsPage() {
  const [token, setToken] = useState("");

  useEffect(() => {
    let active = true;
    void getAdminClientToken().then((value) => {
      if (active) setToken(value);
    });
    return () => {
      active = false;
    };
  }, []);

  return (
    <div>
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs uppercase tracking-[.2em] text-[var(--terracotta)]">
            Lado Command · SEO &amp; Publishing
          </p>
          <h1 className="mt-2 font-serif text-3xl font-bold">Blogs &amp; SEO Studio</h1>
          <p className="mt-2 text-sm opacity-70">
            Open, read, edit, and SEO-optimize blog articles with verified internal ladoorganics.in links only.
          </p>
        </div>
        <Link
          href="/blog"
          target="_blank"
          className="rounded-full border border-[var(--border)] px-4 py-2 text-xs font-bold hover:border-[#c9a66b]"
        >
          Open Public Blog ↗
        </Link>
      </header>
      {token ? (
        <AdminBlogStudio adminToken={token} />
      ) : (
        <div className="mt-6 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6">
          <p className="text-sm">Unlock admin access on the main admin page first.</p>
          <Link href="/admin" className="primary-btn mt-4 inline-flex rounded-xl px-5 py-2">
            Open Admin Login
          </Link>
        </div>
      )}
    </div>
  );
}
