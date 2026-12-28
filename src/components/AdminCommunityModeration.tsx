"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { stripExternalUrls } from "@/lib/community-sanitize";
import LadoLinkedText from "@/components/LadoLinkedText";
import {
  LADO_INTERNAL_DESTINATIONS,
  auditSeoAndLinks,
  autoInsertLadoLinks,
  sanitizeKeepLadoLinks,
} from "@/lib/lado-internal-links";

type AdminPost = {
  id: string;
  author_name: string;
  content: string;
  image_url: string | null;
  storage_path: string | null;
  status: "pending" | "approved" | "rejected";
  moderation_note: string | null;
  moderated_by: string | null;
  likes_count: number;
  comments_count: number;
  created_at: string;
};

type AdminComment = {
  id: string;
  post_id: string;
  author_name: string;
  post_author_name: string;
  content: string;
  status: "pending" | "approved" | "rejected";
  created_at: string;
};

export default function AdminCommunityModeration({ adminToken }: { adminToken: string }) {
  const [posts, setPosts] = useState<AdminPost[]>([]);
  const [comments, setComments] = useState<AdminComment[]>([]);
  const [filter, setFilter] = useState<"pending" | "approved" | "rejected">("approved");
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState("");
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [migrationPending, setMigrationPending] = useState(false);

  const [readingPost, setReadingPost] = useState<AdminPost | null>(null);
  const [editingPost, setEditingPost] = useState<{ id: string; authorName: string; content: string } | null>(null);
  const [editingComment, setEditingComment] = useState<{ id: string; content: string } | null>(null);

  const loadQueue = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/admin/community", {
        headers: { "x-admin-token": adminToken },
        cache: "no-store",
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Unable to load community queue.");
      }
      setPosts(Array.isArray(data.posts) ? data.posts : []);
      setComments(Array.isArray(data.comments) ? data.comments : []);
      setMigrationPending(Boolean(data.migrationPending));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load queue.");
    } finally {
      setLoading(false);
    }
  }, [adminToken]);

  useEffect(() => {
    void loadQueue();
  }, [loadQueue]);

  const act = async (
    action: "approve_post" | "reject_post" | "delete_post" | "approve_comment" | "reject_comment",
    id: string,
    note?: string
  ) => {
    setBusyId(id);
    setError("");
    setNotice("");
    try {
      const res = await fetch("/api/admin/community", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-admin-token": adminToken,
        },
        body: JSON.stringify({ action, id, note }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Moderation update failed.");
      setNotice(
        data.mediaDeleted
          ? "Updated moderation status and deleted uploaded image from Supabase Storage."
          : "Community moderation updated."
      );
      await loadQueue();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Action failed.");
    } finally {
      setBusyId("");
    }
  };

  const savePostEdit = async () => {
    if (!editingPost) return;
    setBusyId(editingPost.id);
    setError("");
    setNotice("");
    try {
      const cleanContent = sanitizeKeepLadoLinks(editingPost.content);
      const res = await fetch("/api/admin/community", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-admin-token": adminToken,
        },
        body: JSON.stringify({
          action: "edit_post",
          id: editingPost.id,
          authorName: editingPost.authorName,
          content: cleanContent,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not update post.");
      setEditingPost(null);
      setNotice("Community post saved. Only ladoorganics.in links remain clickable.");
      await loadQueue();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Save failed.");
    } finally {
      setBusyId("");
    }
  };

  const saveCommentEdit = async () => {
    if (!editingComment) return;
    setBusyId(editingComment.id);
    setError("");
    setNotice("");
    try {
      const cleanContent = sanitizeKeepLadoLinks(editingComment.content);
      const res = await fetch("/api/admin/community", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-admin-token": adminToken,
        },
        body: JSON.stringify({
          action: "edit_comment",
          id: editingComment.id,
          content: cleanContent,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not update comment.");
      setEditingComment(null);
      setNotice("Comment updated.");
      await loadQueue();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Save failed.");
    } finally {
      setBusyId("");
    }
  };

  const editAudit = useMemo(
    () =>
      editingPost
        ? auditSeoAndLinks({ content: editingPost.content, kind: "community" })
        : null,
    [editingPost]
  );

  const pendingPostsCount = posts.filter((p) => p.status === "pending").length;
  const pendingCommentsCount = comments.filter((c) => c.status === "pending").length;
  const filteredPosts = posts.filter((p) => p.status === filter);
  const filteredComments = comments.filter((c) => c.status === filter);

  return (
    <div className="mt-6 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {(["pending", "approved", "rejected"] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setFilter(tab)}
              className={`rounded-full px-4 py-2 text-xs font-bold uppercase tracking-wider transition ${
                filter === tab
                  ? "bg-[#163a24] text-[#f4d47c]"
                  : "border border-[var(--border)] bg-[var(--surface)] opacity-80 hover:opacity-100"
              }`}
            >
              {tab} ({posts.filter((p) => p.status === tab).length} posts ·{" "}
              {comments.filter((c) => c.status === tab).length} replies)
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <span className="text-xs font-semibold text-[var(--terracotta)]">
            Pending Review: {pendingPostsCount} posts · {pendingCommentsCount} replies
          </span>
          <Link
            href="/community"
            target="_blank"
            className="rounded-full border border-[var(--border)] px-3.5 py-1.5 text-xs font-bold hover:border-[#c9a66b]"
          >
            Open Live Community ↗
          </Link>
        </div>
      </div>

      {migrationPending && (
        <div className="rounded-2xl border border-amber-300 bg-amber-50 p-4 text-xs text-amber-900">
          Apply migrations <strong>032_community_feed.sql</strong> and{" "}
          <strong>033_community_moderation_tiers_notifications.sql</strong> on Supabase SQL Editor
          to enable live Community pre-moderation.
        </div>
      )}

      {error && <div role="alert" className="rounded-xl bg-red-50 p-3 text-xs font-semibold text-red-800">{error}</div>}
      {notice && <div role="status" className="rounded-xl bg-emerald-50 p-3 text-xs font-semibold text-emerald-900">{notice}</div>}

      {/* Full Read Modal */}
      {readingPost && (
        <div className="rounded-2xl border border-[#c9a66b]/55 bg-[var(--surface)] p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border)] pb-3">
            <div>
              <h2 className="font-serif text-xl font-bold">{stripExternalUrls(readingPost.author_name)}</h2>
              <p className="text-xs opacity-65">
                {new Date(readingPost.created_at).toLocaleString("en-IN")} · {readingPost.status} · ♥ {readingPost.likes_count} · 💬 {readingPost.comments_count}
              </p>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => {
                  setEditingPost({ id: readingPost.id, authorName: readingPost.author_name, content: readingPost.content });
                  setReadingPost(null);
                }}
                className="rounded-lg bg-[#163a24] px-3 py-1.5 text-xs font-bold text-[#f4d47c]"
              >
                Edit Post &amp; Links
              </button>
              <button
                type="button"
                onClick={() => setReadingPost(null)}
                className="rounded-lg border border-[var(--border)] px-3 py-1.5 text-xs font-bold"
              >
                Close
              </button>
            </div>
          </div>
          <p className="whitespace-pre-line text-sm leading-7">
            <LadoLinkedText text={readingPost.content} />
          </p>
          {readingPost.image_url && (
            <div className="overflow-hidden rounded-xl border border-[var(--border)] bg-white">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={readingPost.image_url} alt="Community attachment" className="max-h-96 w-full object-contain" />
            </div>
          )}
        </div>
      )}

      {/* Edit Post Panel */}
      {editingPost && editAudit && (
        <div className="rounded-2xl border border-[#c9a66b]/60 bg-[var(--surface)] p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-serif text-xl font-bold">Edit Community Post (SEO &amp; Lado Links)</h2>
            <span className="rounded-full bg-[#163a24] px-3 py-1 text-xs font-bold text-[#f4d47c]">
              SEO {editAudit.score}/100 · {editAudit.internalLinks.length} Lado link(s)
            </span>
          </div>

          <label className="block text-xs font-semibold">
            Display Author Name
            <input
              value={editingPost.authorName}
              maxLength={80}
              onChange={(e) => setEditingPost((prev) => (prev ? { ...prev, authorName: e.target.value } : null))}
              className="mt-1 w-full rounded-lg border border-[var(--border)] bg-[var(--bg)] p-2.5 text-sm font-normal"
            />
          </label>

          {/* Lado Internal Links Toolbar */}
          <div className="rounded-xl border border-[#c9a66b]/40 bg-[#163a24]/5 p-3 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-[11px] font-bold uppercase tracking-wider">
                Insert Lado Organics Links (all external links auto-removed)
              </p>
              <button
                type="button"
                onClick={() =>
                  setEditingPost((prev) =>
                    prev ? { ...prev, content: sanitizeKeepLadoLinks(autoInsertLadoLinks(prev.content, 3)) } : null
                  )
                }
                className="rounded-full bg-[#163a24] px-3 py-1 text-[11px] font-bold text-[#f4d47c]"
              >
                Auto-Link Lado Pages
              </button>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {LADO_INTERNAL_DESTINATIONS.slice(0, 10).map((dest) => (
                <button
                  key={dest.href}
                  type="button"
                  onClick={() =>
                    setEditingPost((prev) =>
                      prev
                        ? { ...prev, content: `${prev.content.trimEnd()} [${dest.label}](${dest.href})` }
                        : null
                    )
                  }
                  className="rounded-full border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1 text-[11px] font-semibold hover:border-[#c9a66b]"
                >
                  + {dest.shortLabel}
                </button>
              ))}
            </div>
          </div>

          <label className="block text-xs font-semibold">
            Post Text ({editingPost.content.length}/1500 chars)
            <textarea
              rows={7}
              maxLength={1500}
              value={editingPost.content}
              onChange={(e) => setEditingPost((prev) => (prev ? { ...prev, content: e.target.value } : null))}
              className="mt-1 w-full rounded-lg border border-[var(--border)] bg-[var(--bg)] p-3 text-sm leading-6 font-normal"
            />
          </label>

          {/* Suggested SEO Keyword Pills */}
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider opacity-70">
              Click to Add SEO Keywords
            </p>
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {editAudit.suggestedKeywords.map((kw) => (
                <button
                  key={kw}
                  type="button"
                  onClick={() =>
                    setEditingPost((prev) =>
                      prev ? { ...prev, content: `${prev.content.trimEnd()} ${kw}` } : null
                    )
                  }
                  className="rounded-full border border-[var(--border)] px-2.5 py-0.5 text-[11px] hover:border-[#c9a66b]"
                >
                  + {kw}
                </button>
              ))}
            </div>
          </div>

          {editAudit.externalUrlCount > 0 && (
            <p className="rounded-lg bg-red-50 p-2 text-xs font-semibold text-red-800">
              {editAudit.externalUrlCount} external link(s) detected and will be removed on save.
            </p>
          )}

          <div className="rounded-xl border border-[var(--border)] bg-black/5 p-3">
            <p className="text-[10px] font-bold uppercase tracking-wider opacity-60">Live Preview (clickable internal links)</p>
            <p className="mt-1.5 whitespace-pre-line text-sm leading-relaxed">
              <LadoLinkedText text={editingPost.content} />
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={busyId === editingPost.id}
              onClick={() => void savePostEdit()}
              className="rounded-xl bg-[#163a24] px-5 py-2 text-xs font-bold text-[#f4d47c] disabled:opacity-50"
            >
              Save Changes
            </button>
            <button
              type="button"
              onClick={() => setEditingPost(null)}
              className="rounded-xl border border-[var(--border)] px-4 py-2 text-xs font-bold"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {/* Edit Comment Panel */}
      {editingComment && (
        <div className="rounded-2xl border border-[#c9a66b]/60 bg-[var(--surface)] p-5 space-y-3">
          <h3 className="font-serif text-lg font-bold">Edit Comment</h3>
          <textarea
            rows={4}
            maxLength={600}
            value={editingComment.content}
            onChange={(e) => setEditingComment((prev) => (prev ? { ...prev, content: e.target.value } : null))}
            className="w-full rounded-lg border border-[var(--border)] bg-[var(--bg)] p-3 text-sm"
          />
          <div className="flex gap-2">
            <button
              type="button"
              disabled={busyId === editingComment.id}
              onClick={() => void saveCommentEdit()}
              className="rounded-xl bg-[#163a24] px-4 py-2 text-xs font-bold text-[#f4d47c]"
            >
              Save Reply
            </button>
            <button
              type="button"
              onClick={() => setEditingComment(null)}
              className="rounded-xl border border-[var(--border)] px-4 py-2 text-xs font-bold"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {loading ? (
        <p className="text-sm opacity-70">Loading moderation queue...</p>
      ) : (
        <div className="grid gap-6 lg:grid-cols-2">
          <section className="space-y-4">
            <h2 className="font-serif text-xl font-bold">Community Posts ({filteredPosts.length})</h2>
            {filteredPosts.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-[var(--border)] p-6 text-sm opacity-70">
                No {filter} community posts.
              </div>
            ) : (
              filteredPosts.map((post) => {
                const audit = auditSeoAndLinks({ content: post.content, kind: "community" });
                return (
                  <article
                    key={post.id}
                    className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 space-y-3"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <strong>{stripExternalUrls(post.author_name)}</strong>
                      <span className="opacity-70">
                        SEO {audit.score}/100 · {new Date(post.created_at).toLocaleDateString("en-IN")}
                      </span>
                    </div>
                    <p className="whitespace-pre-line text-sm line-clamp-4">
                      <LadoLinkedText text={post.content} />
                    </p>
                    {post.image_url && (
                      <div className="overflow-hidden rounded-xl border border-[var(--border)] bg-white">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={post.image_url}
                          alt="Submitted WebP upload"
                          className="max-h-52 w-full object-contain"
                        />
                      </div>
                    )}
                    <div className="flex flex-wrap gap-2 pt-2 border-t border-[var(--border)]">
                      <button
                        type="button"
                        onClick={() => setReadingPost(post)}
                        className="rounded-lg border border-[var(--border)] px-3 py-1.5 text-xs font-bold hover:border-[#c9a66b]"
                      >
                        Read
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setEditingPost({ id: post.id, authorName: post.author_name, content: post.content })
                        }
                        className="rounded-lg bg-[#163a24] px-3 py-1.5 text-xs font-bold text-[#f4d47c]"
                      >
                        Edit &amp; Links
                      </button>
                      {post.status !== "approved" && (
                        <button
                          type="button"
                          disabled={busyId === post.id}
                          onClick={() => void act("approve_post", post.id)}
                          className="rounded-lg bg-emerald-800 px-3 py-1.5 text-xs font-bold text-white"
                        >
                          Approve
                        </button>
                      )}
                      {post.status !== "rejected" && (
                        <button
                          type="button"
                          disabled={busyId === post.id}
                          onClick={() =>
                            void act("reject_post", post.id, "Post rejected by steward review.")
                          }
                          className="rounded-lg border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-bold text-amber-900"
                        >
                          Reject
                        </button>
                      )}
                      <button
                        type="button"
                        disabled={busyId === post.id}
                        onClick={() => void act("delete_post", post.id)}
                        className="rounded-lg border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-bold text-red-700"
                      >
                        Delete
                      </button>
                    </div>
                  </article>
                );
              })
            )}
          </section>

          <section className="space-y-4">
            <h2 className="font-serif text-xl font-bold">
              Community Comments ({filteredComments.length})
            </h2>
            {filteredComments.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-[var(--border)] p-6 text-sm opacity-70">
                No {filter} comments.
              </div>
            ) : (
              filteredComments.map((comment) => (
                <article
                  key={comment.id}
                  className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 space-y-2"
                >
                  <div className="flex items-center justify-between text-xs">
                    <strong>
                      {stripExternalUrls(comment.author_name)} → on{" "}
                      {stripExternalUrls(comment.post_author_name)}
                    </strong>
                    <span className="opacity-70">
                      {new Date(comment.created_at).toLocaleDateString("en-IN")}
                    </span>
                  </div>
                  <p className="text-sm"><LadoLinkedText text={comment.content} /></p>
                  <div className="flex flex-wrap gap-2 pt-2">
                    <button
                      type="button"
                      onClick={() => setEditingComment({ id: comment.id, content: comment.content })}
                      className="rounded-lg border border-[var(--border)] px-3 py-1.5 text-xs font-bold"
                    >
                      Edit
                    </button>
                    {comment.status !== "approved" && (
                      <button
                        type="button"
                        disabled={busyId === comment.id}
                        onClick={() => void act("approve_comment", comment.id)}
                        className="rounded-lg bg-emerald-800 px-3 py-1.5 text-xs font-bold text-white"
                      >
                        Approve Reply
                      </button>
                    )}
                    {comment.status !== "rejected" && (
                      <button
                        type="button"
                        disabled={busyId === comment.id}
                        onClick={() => void act("reject_comment", comment.id)}
                        className="rounded-lg border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-bold text-red-700"
                      >
                        Reject Reply
                      </button>
                    )}
                  </div>
                </article>
              ))
            )}
          </section>
        </div>
      )}
    </div>
  );
}
