"use client";

import React, { useCallback, useEffect, useState } from "react";
import { stripExternalUrls } from "@/lib/community-sanitize";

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
  const [filter, setFilter] = useState<"pending" | "approved" | "rejected">("pending");
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState("");
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [migrationPending, setMigrationPending] = useState(false);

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
                  ? "bg-[var(--mud)] text-white"
                  : "border border-[var(--border)] bg-[var(--surface)] text-[var(--muted)]"
              }`}
            >
              {tab} ({posts.filter((p) => p.status === tab).length} posts ·{" "}
              {comments.filter((c) => c.status === tab).length} replies)
            </button>
          ))}
        </div>

        <div className="text-xs font-semibold text-[var(--terracotta)]">
          Awaiting Steward Review: {pendingPostsCount} posts · {pendingCommentsCount} replies
        </div>
      </div>

      {migrationPending && (
        <div className="rounded-2xl border border-amber-300 bg-amber-50 p-4 text-xs text-amber-900">
          Apply migrations <strong>032_community_feed.sql</strong> and{" "}
          <strong>033_community_moderation_tiers_notifications.sql</strong> on Supabase SQL Editor
          to enable live Community pre-moderation.
        </div>
      )}

      {error && <div className="rounded-xl bg-red-50 p-3 text-xs font-semibold text-red-800">{error}</div>}
      {notice && <div className="rounded-xl bg-emerald-50 p-3 text-xs font-semibold text-emerald-900">{notice}</div>}

      {loading ? (
        <p className="text-sm opacity-70">Loading moderation queue...</p>
      ) : (
        <div className="grid gap-6 lg:grid-cols-2">
          <section className="space-y-4">
            <h2 className="font-serif text-xl font-bold">Member Posts ({filteredPosts.length})</h2>
            {filteredPosts.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-[var(--border)] p-6 text-sm opacity-70">
                No {filter} community posts.
              </div>
            ) : (
              filteredPosts.map((post) => (
                <article
                  key={post.id}
                  className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 space-y-3"
                >
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <strong>{stripExternalUrls(post.author_name)}</strong>
                    <span className="opacity-70">
                      {new Date(post.created_at).toLocaleString("en-IN")}
                    </span>
                  </div>
                  <p className="whitespace-pre-line text-sm">{stripExternalUrls(post.content)}</p>
                  {post.image_url && (
                    <div className="overflow-hidden rounded-xl border border-[var(--border)] bg-white">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={post.image_url}
                        alt="Submitted WebP upload"
                        className="max-h-60 w-full object-contain"
                      />
                    </div>
                  )}
                  <div className="flex flex-wrap gap-2 pt-2 border-t border-[var(--border)]">
                    {post.status !== "approved" && (
                      <button
                        type="button"
                        disabled={busyId === post.id}
                        onClick={() => void act("approve_post", post.id)}
                        className="rounded-lg bg-emerald-800 px-3 py-1.5 text-xs font-bold text-white"
                      >
                        Approve Post
                      </button>
                    )}
                    {post.status !== "rejected" && (
                      <button
                        type="button"
                        disabled={busyId === post.id}
                        onClick={() =>
                          void act(
                            "reject_post",
                            post.id,
                            "Post rejected by steward review."
                          )
                        }
                        className="rounded-lg border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-bold text-amber-900"
                      >
                        Reject &amp; Purge Image
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={busyId === post.id}
                      onClick={() => void act("delete_post", post.id)}
                      className="rounded-lg border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-bold text-red-700"
                    >
                      Delete Permanently
                    </button>
                  </div>
                </article>
              ))
            )}
          </section>

          <section className="space-y-4">
            <h2 className="font-serif text-xl font-bold">
              Member Comments ({filteredComments.length})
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
                  <p className="text-sm">{stripExternalUrls(comment.content)}</p>
                  <div className="flex gap-2 pt-2">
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
