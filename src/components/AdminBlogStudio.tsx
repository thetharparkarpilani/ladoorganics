"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import LadoLinkedText from "@/components/LadoLinkedText";
import {
  LADO_INTERNAL_DESTINATIONS,
  auditSeoAndLinks,
  autoInsertLadoLinks,
  sanitizeKeepLadoLinks,
} from "@/lib/lado-internal-links";
import { auditHumanVoice } from "@/lib/lado-voice-guard";

type FaqItem = { q: string; a: string };

type AdminBlogPost = {
  id: string;
  slug: string;
  title: string;
  excerpt: string;
  content_md: string;
  seo_title: string;
  seo_description: string;
  faq_json: FaqItem[];
  author_name: string;
  status: "draft" | "published" | "archived";
  published_at: string | null;
  created_at: string;
  updated_at: string;
};

type Mode = "list" | "read" | "edit" | "create";

function emptyDraft(): Omit<AdminBlogPost, "id" | "published_at" | "created_at" | "updated_at"> {
  return {
    slug: "",
    title: "",
    excerpt: "",
    content_md: "",
    seo_title: "",
    seo_description: "",
    faq_json: [{ q: "", a: "" }],
    author_name: "Lado Organics Farm",
    status: "draft",
  };
}

function renderPreviewBlocks(md: string) {
  const blocks = (md || "").replace(/\r\n/g, "\n").split(/\n{2,}/).map((b) => b.trim()).filter(Boolean);
  return blocks.map((block, idx) => {
    if (block.startsWith("### ")) {
      return <h3 key={idx} className="mt-5 font-serif text-lg font-semibold">{block.slice(4)}</h3>;
    }
    if (block.startsWith("## ") || block.startsWith("# ")) {
      return <h2 key={idx} className="mt-6 font-serif text-xl font-semibold">{block.replace(/^#{1,2}\s+/, "")}</h2>;
    }
    const lines = block.split("\n").map((l) => l.trim()).filter(Boolean);
    if (lines.every((l) => /^[-*]\s+/.test(l))) {
      return (
        <ul key={idx} className="mt-3 list-disc space-y-1.5 pl-5 text-sm leading-relaxed">
          {lines.map((line, i) => (
            <li key={i}><LadoLinkedText text={line.replace(/^[-*]\s+/, "")} /></li>
          ))}
        </ul>
      );
    }
    return (
      <p key={idx} className="mt-3 text-sm leading-7">
        <LadoLinkedText text={block} />
      </p>
    );
  });
}

export default function AdminBlogStudio({ adminToken }: { adminToken: string }) {
  const [posts, setPosts] = useState<AdminBlogPost[]>([]);
  const [isOwner, setIsOwner] = useState(false);
  const [filter, setFilter] = useState<"all" | "published" | "draft">("all");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const [mode, setMode] = useState<Mode>("list");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [form, setForm] = useState(emptyDraft());

  const loadPosts = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/admin/blogs", {
        headers: { "x-admin-token": adminToken },
        cache: "no-store",
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Unable to load blogs.");
      setPosts(Array.isArray(data.posts) ? data.posts : []);
      setIsOwner(Boolean(data.isOwner));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to load blogs.");
    } finally {
      setLoading(false);
    }
  }, [adminToken]);

  useEffect(() => {
    void loadPosts();
  }, [loadPosts]);

  // Support deep-linking directly from Lado AI approval cards: /admin/blogs?edit=<blogId>
  useEffect(() => {
    if (!posts.length || mode !== "list") return;
    try {
      const editId = new URLSearchParams(window.location.search).get("edit");
      if (!editId) return;
      const target = posts.find((p) => p.id === editId);
      if (target) {
        setSelectedId(target.id);
        setForm({
          slug: target.slug,
          title: target.title,
          excerpt: target.excerpt || "",
          content_md: target.content_md || "",
          seo_title: target.seo_title || target.title,
          seo_description: target.seo_description || target.excerpt || "",
          faq_json: Array.isArray(target.faq_json) && target.faq_json.length > 0 ? target.faq_json : [{ q: "", a: "" }],
          author_name: target.author_name || "Lado Organics Farm",
          status: target.status,
        });
        setMode("edit");
        window.history.replaceState({}, "", "/admin/blogs");
      }
    } catch {
      // Ignore query parse failures.
    }
  }, [posts, mode]);

  const openRead = (post: AdminBlogPost) => {
    setSelectedId(post.id);
    setMode("read");
    setError("");
    setNotice("");
  };

  const openEdit = (post: AdminBlogPost) => {
    setSelectedId(post.id);
    setForm({
      slug: post.slug,
      title: post.title,
      excerpt: post.excerpt || "",
      content_md: post.content_md || "",
      seo_title: post.seo_title || post.title,
      seo_description: post.seo_description || post.excerpt || "",
      faq_json: Array.isArray(post.faq_json) && post.faq_json.length > 0 ? post.faq_json : [{ q: "", a: "" }],
      author_name: post.author_name || "Lado Organics Farm",
      status: post.status,
    });
    setMode("edit");
    setError("");
    setNotice("");
  };

  const openCreate = () => {
    setSelectedId(null);
    setForm(emptyDraft());
    setMode("create");
    setError("");
    setNotice("");
  };

  const selectedPost = useMemo(
    () => posts.find((p) => p.id === selectedId) || null,
    [posts, selectedId]
  );

  const filteredPosts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return posts.filter((p) => {
      if (filter !== "all" && p.status !== filter) return false;
      if (!q) return true;
      return `${p.title} ${p.slug} ${p.excerpt}`.toLowerCase().includes(q);
    });
  }, [posts, filter, search]);

  const activeAudit = useMemo(
    () =>
      auditSeoAndLinks({
        title: form.title,
        excerpt: form.excerpt,
        seoTitle: form.seo_title,
        seoDescription: form.seo_description,
        content: form.content_md,
        kind: "blog",
      }),
    [form.title, form.excerpt, form.seo_title, form.seo_description, form.content_md]
  );

  const activeVoice = useMemo(
    () => auditHumanVoice(form.content_md || "", "blog"),
    [form.content_md]
  );

  const insertIntoBody = (snippet: string) => {
    setForm((prev) => ({
      ...prev,
      content_md: prev.content_md
        ? `${prev.content_md.trimEnd()} ${snippet}`
        : snippet,
    }));
  };

  const handleAutoLink = () => {
    const next = sanitizeKeepLadoLinks(autoInsertLadoLinks(form.content_md, 5));
    setForm((prev) => ({ ...prev, content_md: next }));
    setNotice("Auto-linked verified Lado Organics pages and removed any external links.");
  };

  const handleSave = async (nextStatus?: "draft" | "published") => {
    setSaving(true);
    setError("");
    setNotice("");
    try {
      const payload = {
        ...form,
        content_md: sanitizeKeepLadoLinks(form.content_md),
        status: nextStatus || form.status,
        faq_json: form.faq_json.filter((f) => f.q.trim() && f.a.trim()),
      };
      const isCreate = mode === "create";
      const res = await fetch("/api/admin/blogs", {
        method: isCreate ? "POST" : "PATCH",
        headers: {
          "Content-Type": "application/json",
          "x-admin-token": adminToken,
        },
        body: JSON.stringify(isCreate ? payload : { id: selectedId, ...payload }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not save blog.");
      const saved = data.post as AdminBlogPost;
      await loadPosts();
      setSelectedId(saved.id);
      setForm({
        slug: saved.slug,
        title: saved.title,
        excerpt: saved.excerpt || "",
        content_md: saved.content_md || "",
        seo_title: saved.seo_title || "",
        seo_description: saved.seo_description || "",
        faq_json: Array.isArray(saved.faq_json) && saved.faq_json.length > 0 ? saved.faq_json : [{ q: "", a: "" }],
        author_name: saved.author_name || "Lado Organics Farm",
        status: saved.status,
      });
      setMode("edit");
      setNotice(
        saved.status === "published"
          ? `Saved & live at /blog/${saved.slug} (Google sitemap updated).`
          : "Draft saved safely."
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save blog.");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!window.confirm("Delete this blog post permanently?")) return;
    setSaving(true);
    setError("");
    try {
      const res = await fetch(`/api/admin/blogs?id=${encodeURIComponent(id)}`, {
        method: "DELETE",
        headers: { "x-admin-token": adminToken },
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not delete blog.");
      await loadPosts();
      setSelectedId(null);
      setMode("list");
      setNotice("Blog post deleted.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Delete failed.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mt-6 space-y-5">
      {error && (
        <div role="alert" className="rounded-xl border border-red-300 bg-red-50 px-4 py-3 text-xs font-semibold text-red-800">
          {error}
        </div>
      )}
      {notice && (
        <div role="status" className="rounded-xl border border-emerald-300 bg-emerald-50 px-4 py-3 text-xs font-semibold text-emerald-900">
          {notice}
        </div>
      )}

      {mode === "list" && (
        <>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              {(["all", "published", "draft"] as const).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setFilter(tab)}
                  className={`rounded-full px-4 py-1.5 text-xs font-bold uppercase tracking-wider transition ${
                    filter === tab
                      ? "bg-[#163a24] text-[#f4d47c]"
                      : "border border-[var(--border)] bg-[var(--surface)] opacity-80 hover:opacity-100"
                  }`}
                >
                  {tab} ({tab === "all" ? posts.length : posts.filter((p) => p.status === tab).length})
                </button>
              ))}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search title or slug..."
                className="rounded-full border border-[var(--border)] bg-[var(--surface)] px-4 py-1.5 text-xs outline-none"
              />
              <button
                type="button"
                onClick={openCreate}
                className="rounded-full bg-[#163a24] px-4 py-2 text-xs font-bold text-[#f4d47c] hover:bg-[#102a1b]"
              >
                + New Blog Post
              </button>
            </div>
          </div>

          {loading ? (
            <p className="text-sm opacity-70">Loading blogs...</p>
          ) : filteredPosts.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[var(--border)] p-8 text-center text-sm opacity-75">
              No blog posts match this filter yet.
            </div>
          ) : (
            <div className="grid gap-4 md:grid-cols-2">
              {filteredPosts.map((post) => {
                const audit = auditSeoAndLinks({
                  title: post.title,
                  excerpt: post.excerpt,
                  seoTitle: post.seo_title,
                  seoDescription: post.seo_description,
                  content: post.content_md,
                  kind: "blog",
                });
                return (
                  <article
                    key={post.id}
                    className="flex flex-col justify-between rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 space-y-3"
                  >
                    <div>
                      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-bold uppercase tracking-wider">
                        <span
                          className={`rounded-full px-2.5 py-0.5 ${
                            post.status === "published"
                              ? "bg-emerald-900/15 text-emerald-800"
                              : "bg-amber-500/20 text-amber-800"
                          }`}
                        >
                          {post.status}
                        </span>
                        <span className="opacity-70">
                          SEO {audit.score}/100 · {audit.internalLinks.length} Lado link(s)
                        </span>
                      </div>
                      <h2 className="mt-2 font-serif text-lg font-bold leading-snug">{post.title}</h2>
                      <p className="mt-1 text-xs opacity-70 line-clamp-2">{post.excerpt || post.content_md.slice(0, 140)}</p>
                      <p className="mt-2 text-[11px] opacity-60">
                        {audit.wordCount} words · /blog/{post.slug}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 border-t border-[var(--border)] pt-3">
                      <button
                        type="button"
                        onClick={() => openRead(post)}
                        className="rounded-lg border border-[var(--border)] px-3 py-1.5 text-xs font-bold hover:border-[#c9a66b]"
                      >
                        Read
                      </button>
                      <button
                        type="button"
                        onClick={() => openEdit(post)}
                        className="rounded-lg bg-[#163a24] px-3 py-1.5 text-xs font-bold text-[#f4d47c] hover:bg-[#102a1b]"
                      >
                        Edit &amp; SEO
                      </button>
                      {post.status === "published" && (
                        <Link
                          href={`/blog/${post.slug}`}
                          target="_blank"
                          className="rounded-lg border border-[var(--border)] px-3 py-1.5 text-xs font-semibold hover:underline"
                        >
                          View Live ↗
                        </Link>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </>
      )}

      {mode === "read" && selectedPost && (
        <article className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border)] pb-4">
            <button
              type="button"
              onClick={() => setMode("list")}
              className="rounded-lg border border-[var(--border)] px-3 py-1.5 text-xs font-bold"
            >
              ← All Blogs
            </button>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => openEdit(selectedPost)}
                className="rounded-lg bg-[#163a24] px-4 py-1.5 text-xs font-bold text-[#f4d47c]"
              >
                Edit &amp; Add SEO Links
              </button>
              {selectedPost.status === "published" && (
                <Link
                  href={`/blog/${selectedPost.slug}`}
                  target="_blank"
                  className="rounded-lg border border-[var(--border)] px-3 py-1.5 text-xs font-bold"
                >
                  Open Live Page ↗
                </Link>
              )}
            </div>
          </div>

          <header>
            <p className="text-[11px] font-bold uppercase tracking-widest opacity-60">
              {selectedPost.status} · /blog/{selectedPost.slug} · {selectedPost.author_name}
            </p>
            <h2 className="mt-2 font-serif text-3xl font-bold">{selectedPost.title}</h2>
            {selectedPost.excerpt && (
              <p className="mt-3 rounded-xl border border-[var(--border)] bg-black/5 p-4 text-sm italic">
                {selectedPost.excerpt}
              </p>
            )}
          </header>

          <div className="max-w-3xl">{renderPreviewBlocks(selectedPost.content_md)}</div>

          {Array.isArray(selectedPost.faq_json) && selectedPost.faq_json.length > 0 && (
            <section className="border-t border-[var(--border)] pt-4 space-y-2">
              <h3 className="font-serif text-lg font-bold">FAQs</h3>
              {selectedPost.faq_json.map((f, i) => (
                <div key={i} className="rounded-xl border border-[var(--border)] p-3 text-xs">
                  <strong>{f.q}</strong>
                  <p className="mt-1 opacity-80">{f.a}</p>
                </div>
              ))}
            </section>
          )}
        </article>
      )}

      {(mode === "edit" || mode === "create") && (
        <div className="grid gap-6 lg:grid-cols-3">
          {/* Editor Column */}
          <div className="lg:col-span-2 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border)] pb-3">
              <button
                type="button"
                onClick={() => setMode("list")}
                className="rounded-lg border border-[var(--border)] px-3 py-1.5 text-xs font-bold"
              >
                ← Back to List
              </button>
              <div className="flex flex-wrap gap-2">
                {mode === "edit" && selectedPost && (
                  <button
                    type="button"
                    onClick={() => openRead(selectedPost)}
                    className="rounded-lg border border-[var(--border)] px-3 py-1.5 text-xs font-bold"
                  >
                    Read Preview
                  </button>
                )}
                {mode === "edit" && isOwner && selectedId && (
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => void handleDelete(selectedId)}
                    className="rounded-lg border border-red-300 bg-red-50 px-3 py-1.5 text-xs font-bold text-red-700"
                  >
                    Delete
                  </button>
                )}
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block text-xs font-semibold sm:col-span-2">
                Blog Title
                <input
                  value={form.title}
                  onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))}
                  maxLength={180}
                  className="mt-1 w-full rounded-lg border border-[var(--border)] bg-[var(--bg)] p-2.5 text-sm font-normal"
                />
              </label>
              <label className="block text-xs font-semibold">
                URL Slug (/blog/...)
                <input
                  value={form.slug}
                  onChange={(e) => setForm((p) => ({ ...p, slug: e.target.value }))}
                  placeholder="auto-generated-from-title"
                  className="mt-1 w-full rounded-lg border border-[var(--border)] bg-[var(--bg)] p-2.5 text-xs font-normal"
                />
              </label>
              <label className="block text-xs font-semibold">
                Author Name
                <input
                  value={form.author_name}
                  onChange={(e) => setForm((p) => ({ ...p, author_name: e.target.value }))}
                  className="mt-1 w-full rounded-lg border border-[var(--border)] bg-[var(--bg)] p-2.5 text-xs font-normal"
                />
              </label>
            </div>

            <label className="block text-xs font-semibold">
              Summary / Excerpt
              <textarea
                rows={2}
                value={form.excerpt}
                onChange={(e) => setForm((p) => ({ ...p, excerpt: e.target.value }))}
                maxLength={450}
                className="mt-1 w-full rounded-lg border border-[var(--border)] bg-[var(--bg)] p-2.5 text-sm font-normal"
              />
            </label>

            {/* Quick Internal Lado Link Inserter */}
            <div className="rounded-xl border border-[#c9a66b]/45 bg-[#163a24]/5 p-3 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-[11px] font-bold uppercase tracking-wider">
                  Insert Lado Organics Links Only (blocks all external links)
                </p>
                <button
                  type="button"
                  onClick={handleAutoLink}
                  className="rounded-full bg-[#163a24] px-3 py-1 text-[11px] font-bold text-[#f4d47c]"
                >
                  Auto-Link Lado Pages
                </button>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {LADO_INTERNAL_DESTINATIONS.map((dest) => (
                  <button
                    key={dest.href}
                    type="button"
                    onClick={() => insertIntoBody(`[${dest.label}](${dest.href})`)}
                    className="rounded-full border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1 text-[11px] font-semibold hover:border-[#c9a66b]"
                  >
                    + {dest.shortLabel}
                  </button>
                ))}
              </div>
            </div>

            <label className="block text-xs font-semibold">
              Article Content (Markdown — only ladoorganics.in links stay clickable)
              <textarea
                rows={16}
                value={form.content_md}
                onChange={(e) => setForm((p) => ({ ...p, content_md: e.target.value }))}
                className="mt-1 w-full rounded-lg border border-[var(--border)] bg-[var(--bg)] p-3 font-mono text-xs leading-6 font-normal"
              />
            </label>

            {/* SEO Fields */}
            <div className="grid gap-3 sm:grid-cols-2 border-t border-[var(--border)] pt-4">
              <label className="block text-xs font-semibold sm:col-span-2">
                Google SEO Title ({form.seo_title.length}/65 chars ideal)
                <input
                  value={form.seo_title}
                  onChange={(e) => setForm((p) => ({ ...p, seo_title: e.target.value }))}
                  maxLength={90}
                  className="mt-1 w-full rounded-lg border border-[var(--border)] bg-[var(--bg)] p-2.5 text-sm font-normal"
                />
              </label>
              <label className="block text-xs font-semibold sm:col-span-2">
                Google SEO Description ({form.seo_description.length}/160 chars ideal)
                <textarea
                  rows={2}
                  value={form.seo_description}
                  onChange={(e) => setForm((p) => ({ ...p, seo_description: e.target.value }))}
                  maxLength={190}
                  className="mt-1 w-full rounded-lg border border-[var(--border)] bg-[var(--bg)] p-2.5 text-xs font-normal"
                />
              </label>
            </div>

            {/* FAQ Editor */}
            <div className="space-y-2 border-t border-[var(--border)] pt-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider">FAQs (helps Google Rich Results)</span>
                <button
                  type="button"
                  onClick={() => setForm((p) => ({ ...p, faq_json: [...p.faq_json, { q: "", a: "" }] }))}
                  className="rounded-full border border-[var(--border)] px-3 py-1 text-[11px] font-bold"
                >
                  + Add FAQ
                </button>
              </div>
              {form.faq_json.map((faq, idx) => (
                <div key={idx} className="grid gap-2 rounded-xl border border-[var(--border)] p-3">
                  <input
                    value={faq.q}
                    placeholder="Question"
                    onChange={(e) =>
                      setForm((p) => ({
                        ...p,
                        faq_json: p.faq_json.map((item, i) => (i === idx ? { ...item, q: e.target.value } : item)),
                      }))
                    }
                    className="rounded-lg border border-[var(--border)] bg-[var(--bg)] px-2.5 py-1.5 text-xs"
                  />
                  <textarea
                    rows={2}
                    value={faq.a}
                    placeholder="Answer"
                    onChange={(e) =>
                      setForm((p) => ({
                        ...p,
                        faq_json: p.faq_json.map((item, i) => (i === idx ? { ...item, a: e.target.value } : item)),
                      }))
                    }
                    className="rounded-lg border border-[var(--border)] bg-[var(--bg)] px-2.5 py-1.5 text-xs"
                  />
                </div>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-3 border-t border-[var(--border)] pt-4">
              <button
                type="button"
                disabled={saving}
                onClick={() => void handleSave()}
                className="rounded-xl bg-[#163a24] px-5 py-2.5 text-xs font-bold text-[#f4d47c] disabled:opacity-50"
              >
                {saving ? "Saving..." : "Save Changes"}
              </button>
              {isOwner && form.status !== "published" && (
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => void handleSave("published")}
                  className="rounded-xl bg-emerald-700 px-5 py-2.5 text-xs font-bold text-white disabled:opacity-50"
                >
                  Save &amp; Publish Live
                </button>
              )}
              {isOwner && form.status === "published" && (
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => void handleSave("draft")}
                  className="rounded-xl border border-amber-400 px-4 py-2 text-xs font-bold text-amber-800 disabled:opacity-50"
                >
                  Move to Draft
                </button>
              )}
              {form.slug && form.status === "published" && (
                <Link
                  href={`/blog/${form.slug}`}
                  target="_blank"
                  className="text-xs font-bold underline"
                >
                  Open Live Blog ↗
                </Link>
              )}
            </div>
          </div>

          {/* Live SEO + Google Preview Sidebar */}
          <aside className="space-y-4">
            <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 space-y-3">
              <h3 className="text-xs font-extrabold uppercase tracking-wider">Google Search Preview</h3>
              <div className="rounded-xl border border-[var(--border)] bg-white p-3.5 text-left text-neutral-900">
                <p className="text-[11px] text-neutral-600">
                  https://ladoorganics.in › blog › {form.slug || "your-article"}
                </p>
                <p className="mt-1 text-base font-medium leading-snug text-[#1a0dab]">
                  {form.seo_title || form.title || "Your SEO title"}
                </p>
                <p className="mt-1 text-xs leading-relaxed text-neutral-700 line-clamp-2">
                  {form.seo_description || form.excerpt || "Your Google search description appears here."}
                </p>
              </div>
            </div>

            <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-extrabold uppercase tracking-wider">SEO &amp; Links Score</h3>
                <span className="rounded-full bg-[#163a24] px-2.5 py-0.5 text-xs font-bold text-[#f4d47c]">
                  {activeAudit.score}/100
                </span>
              </div>
              <p className="text-xs opacity-75">
                {activeAudit.wordCount} words · {activeAudit.internalLinks.length} Lado link(s) · Voice {activeVoice.score}/100
              </p>
              {activeAudit.externalUrlCount > 0 && (
                <p className="rounded-lg bg-red-50 p-2 text-xs font-semibold text-red-800">
                  {activeAudit.externalUrlCount} external link(s) detected — will be stripped on save.
                </p>
              )}
              {activeAudit.tips.length > 0 && (
                <ul className="space-y-1 text-xs opacity-80 list-disc pl-4">
                  {activeAudit.tips.map((tip, i) => <li key={i}>{tip}</li>)}
                </ul>
              )}
              <div className="pt-2">
                <p className="text-[11px] font-bold uppercase tracking-wider opacity-70">
                  Matched SEO Keywords ({activeAudit.matchedKeywords.length})
                </p>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {activeAudit.matchedKeywords.map((kw) => (
                    <span key={kw} className="rounded-full bg-emerald-900/15 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-800">
                      ✓ {kw}
                    </span>
                  ))}
                </div>
              </div>
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider opacity-70">
                  Click to Add Missing SEO Words
                </p>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {activeAudit.suggestedKeywords.map((kw) => (
                    <button
                      key={kw}
                      type="button"
                      onClick={() => insertIntoBody(kw)}
                      className="rounded-full border border-[var(--border)] px-2.5 py-0.5 text-[11px] hover:border-[#c9a66b]"
                    >
                      + {kw}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}
