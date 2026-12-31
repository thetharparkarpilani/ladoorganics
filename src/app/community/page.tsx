"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { isExternalAnchor, stripExternalUrls } from "@/lib/community-sanitize";
import LadoLinkedText from "@/components/LadoLinkedText";
import {
  COMMUNITY_IMAGE_MAX_BYTES,
  COMMUNITY_IMAGE_MAX_WIDTH,
  compressImageToWebP,
} from "@/lib/image-compression";

type FeedComment = {
  id: string;
  authorName: string;
  content: string;
  status?: string;
  createdAt: string;
};

type FeedPost = {
  id: string;
  authorName: string;
  isAdminPost?: boolean;
  isOfficialBrand?: boolean;
  content: string;
  imageUrl: string | null;
  status?: string;
  moderationNote?: string | null;
  likesCount: number;
  commentsCount: number;
  viewerHasLiked: boolean;
  createdAt: string;
  comments: FeedComment[];
};

type VerifiedReview = {
  id: string | number;
  author_name: string;
  rating: number;
  product_name?: string | null;
  comment: string;
};

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  return `${(bytes / 1024).toFixed(1)} KB`;
}

function formatDate(iso: string): string {
  try {
    return new Date(iso).toLocaleDateString("en-IN", {
      day: "numeric",
      month: "short",
      year: "numeric",
    });
  } catch {
    return "Just now";
  }
}

export default function CommunityPage() {
  const router = useRouter();
  const feedContainerRef = useRef<HTMLDivElement | null>(null);

  const [activeTab, setActiveTab] = useState<"feed" | "reviews">("feed");
  const [viewerName, setViewerName] = useState<string>("Lado Member");
  const [posts, setPosts] = useState<FeedPost[]>([]);
  const [loadingPosts, setLoadingPosts] = useState(true);
  const [migrationPending, setMigrationPending] = useState(false);

  const [reviews, setReviews] = useState<VerifiedReview[]>([]);
  const [loadingReviews, setLoadingReviews] = useState(true);

  const [postText, setPostText] = useState("");
  const [compressedFile, setCompressedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string>("");
  const [compressionStats, setCompressionStats] = useState<string>("");
  const [compressing, setCompressing] = useState(false);
  const [submittingPost, setSubmittingPost] = useState(false);
  const [statusMessage, setStatusMessage] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const [blockedLinkNotice, setBlockedLinkNotice] = useState("");

  const [commentDrafts, setCommentDrafts] = useState<Record<string, string>>({});
  const [submittingCommentId, setSubmittingCommentId] = useState<string | null>(null);
  const [togglingLikeId, setTogglingLikeId] = useState<string | null>(null);
  const [reportingPostId, setReportingPostId] = useState<string | null>(null);
  const [reportedIds, setReportedIds] = useState<string[]>([]);

  // Walled Garden: Global click listener blocking external links inside the community feed container
  useEffect(() => {
    const container = feedContainerRef.current;
    if (!container) return;

    const handleFeedClick = (event: MouseEvent) => {
      const target = event.target as HTMLElement | null;
      const anchor = target?.closest?.("a");
      if (!anchor) return;

      if (isExternalAnchor(anchor, window.location.hostname)) {
        event.preventDefault();
        event.stopPropagation();
        setBlockedLinkNotice("External links are disabled in the Lado community.");
      }
    };

    container.addEventListener("click", handleFeedClick, true);
    return () => container.removeEventListener("click", handleFeedClick, true);
  }, []);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  const loadFeed = useCallback(async () => {
    setLoadingPosts(true);
    try {
      const res = await fetch("/api/community/posts", { cache: "no-store" });
      if (res.status === 401) {
        router.push("/dashboard?restricted=true");
        return;
      }
      const data = await res.json();
      if (!res.ok) {
        setErrorMessage(data.error || "Unable to load community posts right now.");
      } else {
        setPosts(Array.isArray(data.posts) ? data.posts : []);
        setMigrationPending(Boolean(data.migrationPending));
        if (data.viewer?.name) setViewerName(String(data.viewer.name));
      }
    } catch {
      setErrorMessage("Could not connect to the community feed.");
    } finally {
      setLoadingPosts(false);
    }
  }, [router]);

  useEffect(() => {
    const id = window.setTimeout(() => {
      void loadFeed();
    }, 0);
    fetch("/api/community/reviews")
      .then((res) => res.json())
      .then((data) => {
        if (Array.isArray(data.reviews)) setReviews(data.reviews);
      })
      .catch(() => undefined)
      .finally(() => setLoadingReviews(false));
    return () => window.clearTimeout(id);
  }, [loadFeed]);

  const clearSelectedImage = () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setCompressedFile(null);
    setPreviewUrl("");
    setCompressionStats("");
  };

  const handleImageSelect = async (event: React.ChangeEvent<HTMLInputElement>) => {
    setErrorMessage("");
    const fileList = event.target.files;
    if (!fileList || fileList.length === 0) return;

    if (fileList.length > 1) {
      setErrorMessage("Strict limit: only 1 image per post is permitted.");
      event.target.value = "";
      return;
    }

    const rawFile = fileList[0];
    setCompressing(true);
    setCompressionStats("");
    try {
      const webpFile = await compressImageToWebP(rawFile, {
        maxWidth: COMMUNITY_IMAGE_MAX_WIDTH,
        maxBytes: COMMUNITY_IMAGE_MAX_BYTES,
      });
      if (previewUrl) URL.revokeObjectURL(previewUrl);
      setCompressedFile(webpFile);
      setPreviewUrl(URL.createObjectURL(webpFile));
      setCompressionStats(`Photo ready (${formatBytes(webpFile.size)})`);
    } catch (err) {
      clearSelectedImage();
      setErrorMessage(err instanceof Error ? err.message : "Could not compress image.");
    } finally {
      setCompressing(false);
      event.target.value = "";
    }
  };

  const handleCreatePost = async (event: React.FormEvent) => {
    event.preventDefault();
    setErrorMessage("");
    setStatusMessage("");

    const trimmed = postText.trim();
    if (!trimmed) {
      setErrorMessage("Write a short note or story before publishing.");
      return;
    }

    setSubmittingPost(true);
    try {
      let imageUrl: string | null = null;
      let storagePath: string | null = null;

      if (compressedFile) {
        const uploadData = new FormData();
        uploadData.append("file", compressedFile);
        const uploadRes = await fetch("/api/community/upload", {
          method: "POST",
          body: uploadData,
        });
        const uploadJson = await uploadRes.json();
        if (!uploadRes.ok) {
          throw new Error(uploadJson.error || "Image upload failed.");
        }
        imageUrl = String(uploadJson.imageUrl || "");
        storagePath = String(uploadJson.storagePath || "");
      }

      const postRes = await fetch("/api/community/posts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          content: trimmed,
          imageUrl,
          storagePath,
        }),
      });
      const postJson = await postRes.json();
      if (!postRes.ok) {
        throw new Error(postJson.error || "Could not publish your post.");
      }

      setPosts((prev) => [postJson.post as FeedPost, ...prev]);
      setPostText("");
      clearSelectedImage();
      setStatusMessage(
        postJson.heldForReview
          ? (postJson.post?.moderationNote ||
              "Your post is waiting for a quick safety review before going live.")
          : postJson.linksStripped
            ? "Your post is live! External links were removed so members stay safely inside Lado Organics."
            : "Your post is now live in the community!"
      );
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : "Could not publish your post.");
    } finally {
      setSubmittingPost(false);
    }
  };

  const handleReportPost = async (postId: string) => {
    setErrorMessage("");
    setReportingPostId(postId);
    try {
      const res = await fetch(`/api/community/posts/${encodeURIComponent(postId)}/report`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason: "spam" }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not report post.");
      setReportedIds((prev) => (prev.includes(postId) ? prev : [...prev, postId]));
      if (data.autoHidden) {
        setPosts((prev) =>
          prev.map((p) =>
            p.id === postId
              ? { ...p, status: "pending", moderationNote: "Auto-held for owner review after multiple member reports." }
              : p
          )
        );
        setStatusMessage("Thanks — this post has been hidden and sent to the owner for review.");
      } else {
        setStatusMessage("Thanks — your report was logged for our moderation team.");
      }
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : "Could not submit report.");
    } finally {
      setReportingPostId(null);
    }
  };

  const handleToggleLike = async (postId: string) => {
    if (togglingLikeId) return;
    setTogglingLikeId(postId);
    try {
      const res = await fetch(`/api/community/posts/${encodeURIComponent(postId)}/like`, {
        method: "POST",
      });
      const data = await res.json();
      if (res.ok) {
        setPosts((prev) =>
          prev.map((post) =>
            post.id === postId
              ? {
                  ...post,
                  viewerHasLiked: Boolean(data.liked),
                  likesCount: Number(data.likesCount ?? post.likesCount),
                }
              : post
          )
        );
      }
    } finally {
      setTogglingLikeId(null);
    }
  };

  const handleAddComment = async (postId: string) => {
    const draft = (commentDrafts[postId] || "").trim();
    if (!draft || submittingCommentId) return;

    setSubmittingCommentId(postId);
    setErrorMessage("");
    try {
      const res = await fetch(`/api/community/posts/${encodeURIComponent(postId)}/comments`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content: draft }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Could not add comment.");
      }

      setPosts((prev) =>
        prev.map((post) =>
          post.id === postId
            ? {
                ...post,
                commentsCount: Number(data.commentsCount ?? post.commentsCount + 1),
                comments: [...post.comments, data.comment as FeedComment],
              }
            : post
        )
      );
      setCommentDrafts((prev) => ({ ...prev, [postId]: "" }));
      if (data.heldForReview) {
        setStatusMessage(data.moderationNote || "Your comment was held for quick safety review.");
      } else if (data.linksStripped) {
        setStatusMessage("Comment posted! External links were removed to keep members safe.");
      }
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : "Could not post comment.");
    } finally {
      setSubmittingCommentId(null);
    }
  };

  return (
    <main className="lado-community-page min-h-screen py-10 px-4 sm:px-6 lg:px-8">
      <div className="max-w-4xl mx-auto">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
          <Link
            href="/"
            className="text-xs font-bold uppercase tracking-widest text-[#123320] hover:text-[var(--terracotta)] hover:underline"
          >
            ← Back to Lado Organics Home
          </Link>
          <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#8b6c30]">
            Member Circle · Signed in as {viewerName}
          </span>
        </div>

        {/* Members-Only Community Hero */}
        <section className="lado-heritage-hero p-6 sm:p-11 mb-8">
          <div className="relative z-10">
            <span className="lado-pilani-seal mb-4">Pilani Member Circle · Rajasthan</span>
            <h1 className="text-3xl sm:text-5xl font-serif font-bold text-[#fffaf0] mb-4">
              Lado Organics Community
            </h1>
            <p className="text-sm sm:text-base text-[#faf4e6]/85 max-w-2xl leading-relaxed">
              A quiet space for Lado households to share recipes with A2 Bilona Ghee, kitchen
              rituals, Bhunga farm visits, and honest feedback without spam or outside links.
            </p>
            <div className="mt-7 flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => setActiveTab("feed")}
                className={
                  activeTab === "feed"
                    ? "lado-gold-btn"
                    : "inline-flex items-center rounded-full border border-white/30 px-5 py-2.5 text-sm font-bold text-[#faf4e6] hover:border-[#e9c76b]"
                }
              >
                Member Feed ({posts.length})
              </button>
              <button
                type="button"
                onClick={() => setActiveTab("reviews")}
                className={
                  activeTab === "reviews"
                    ? "lado-gold-btn"
                    : "inline-flex items-center rounded-full border border-white/30 px-5 py-2.5 text-sm font-bold text-[#faf4e6] hover:border-[#e9c76b]"
                }
              >
                Verified Reviews ({reviews.length})
              </button>
              <Link
                href="/dashboard/rewards"
                className="inline-flex items-center rounded-full border border-white/30 px-5 py-2.5 text-sm font-bold text-[#faf4e6] hover:border-[#e9c76b]"
              >
                Rewards &amp; Referrals →
              </Link>
            </div>
          </div>
        </section>

        <div
          ref={feedContainerRef}
          id="community-walled-garden"
          className="space-y-8"
        >
          {blockedLinkNotice && (
            <div
              role="status"
              className="rounded-2xl border border-[#e3c168] bg-[#fffbeb] px-4 py-3 text-xs font-semibold text-[#6b460b]"
            >
              {blockedLinkNotice}
            </div>
          )}

          {activeTab === "feed" ? (
            <>
              {/* Post Composer */}
              <form
                onSubmit={handleCreatePost}
                className="lado-heritage-card p-6 sm:p-8 space-y-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="font-serif text-2xl font-bold text-[#123320]">
                    Share with the Community
                  </h2>
                  <span className="rounded-full bg-[#edf5ef] px-3 py-1 text-[11px] font-bold text-[#163a24]">
                    1 compressed WebP photo (&lt;200KB) · ladoorganics.in links only
                  </span>
                </div>

                <label htmlFor="community-post-input" className="sr-only">
                  Write a community post
                </label>
                <textarea
                  id="community-post-input"
                  rows={4}
                  maxLength={1500}
                  value={postText}
                  onChange={(e) => setPostText(e.target.value)}
                  placeholder="Share how your family uses Bilona ghee, Dhoop evening rituals, or soil tips from your garden..."
                  className="w-full rounded-2xl border border-[#d7ccb0] bg-white p-4 text-sm text-[#102a1b] outline-none focus:border-[#163a24]"
                />

                {previewUrl && (
                  <div className="relative overflow-hidden rounded-2xl border border-[#e4dbc5] bg-[#f8f3e6] p-3">
                    <div className="flex flex-wrap items-center justify-between gap-2 pb-2">
                      <span className="text-xs font-semibold text-[#163a24]">
                        {compressionStats}
                      </span>
                      <button
                        type="button"
                        onClick={clearSelectedImage}
                        className="rounded-full border border-[#d7ccb0] px-3 py-1 text-xs font-bold text-[#7c2d12] hover:bg-white"
                      >
                        Remove image
                      </button>
                    </div>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={previewUrl}
                      alt="Compressed WebP upload preview"
                      className="max-h-72 w-full rounded-xl object-contain bg-white"
                    />
                  </div>
                )}

                {errorMessage && (
                  <p role="alert" className="rounded-xl bg-red-50 px-4 py-2.5 text-xs font-semibold text-red-800">
                    {errorMessage}
                  </p>
                )}
                {statusMessage && (
                  <p role="status" className="rounded-xl bg-[#edf5ef] px-4 py-2.5 text-xs font-semibold text-[#163a24]">
                    {statusMessage}
                  </p>
                )}

                <div className="flex flex-wrap items-center justify-between gap-4 pt-2">
                  <label className="inline-flex cursor-pointer items-center gap-2 rounded-full border border-[#163a24]/25 bg-white px-4 py-2 text-xs font-bold text-[#163a24] transition hover:border-[#163a24]">
                    <span>{compressing ? "Compressing to WebP…" : "Attach 1 Photo"}</span>
                    <input
                      type="file"
                      accept="image/*"
                      disabled={compressing || submittingPost}
                      onChange={handleImageSelect}
                      className="sr-only"
                    />
                  </label>

                  <button
                    type="submit"
                    disabled={compressing || submittingPost || !postText.trim()}
                    className="rounded-full bg-[#163a24] px-6 py-2.5 text-sm font-bold text-[#fdf7e7] transition hover:bg-[#102a1b] disabled:opacity-50"
                  >
                    {submittingPost ? "Publishing..." : "Publish Post"}
                  </button>
                </div>
              </form>

              {migrationPending && (
                <div className="rounded-2xl border border-[#e3c168] bg-[#fffbeb] p-5 text-xs text-[#6b460b]">
                  <strong>Warming up the Garden:</strong> Live member stories are being prepared.
                  Meanwhile, explore Verified Customer Reviews above or visit Rewards &amp; Referrals.
                </div>
              )}

              {/* Community Posts Feed */}
              {loadingPosts ? (
                <div className="py-12 text-center text-sm text-[#515e52]">
                  Loading the Pilani community feed...
                </div>
              ) : posts.length === 0 ? (
                <div className="lado-heritage-card p-10 text-center">
                  <h3 className="font-serif text-xl font-bold text-[#123320]">
                    Start the first conversation
                  </h3>
                  <p className="mt-2 text-sm text-[#515e52]">
                    Share a kitchen photo, a Bilona recipe, or ask fellow members about Tharparkar dairy care.
                  </p>
                </div>
              ) : (
                <div className="space-y-6">
                  {posts.map((post) => (
                    <article
                      key={post.id}
                      className="lado-heritage-card p-6 space-y-4"
                    >
                      <header className="flex items-center justify-between gap-3">
                        <div className="flex items-center gap-3">
                          {post.isOfficialBrand ? (
                            <span className="grid h-10 w-10 shrink-0 place-items-center overflow-hidden rounded-full border border-[#c9a66b]/70 bg-white shadow-sm">
                              <Image
                                src="/images/lado-organics/Ladologo.png"
                                alt="Lado Organics logo"
                                width={40}
                                height={40}
                                sizes="40px"
                                className="h-full w-full object-contain p-0.5"
                              />
                            </span>
                          ) : (
                            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-[#163a24] font-serif text-sm font-bold text-[#f4d47c]">
                              {post.authorName.slice(0, 1).toUpperCase()}
                            </span>
                          )}
                          <div>
                            <h3 className="text-sm font-bold text-[#102a1b]">
                              {stripExternalUrls(post.authorName)}
                            </h3>
                            <time className="text-xs text-[#515e52]">
                              {formatDate(post.createdAt)}
                            </time>
                          </div>
                        </div>
                        <span
                          className={`rounded-full px-3 py-1 text-[10px] font-extrabold uppercase tracking-wider ${
                            post.status === "pending"
                              ? "bg-[#fffbeb] text-[#9b6a16] border border-[#e3c168]/60"
                              : post.status === "rejected"
                                ? "bg-red-50 text-red-800 border border-red-200"
                                : post.isAdminPost
                                  ? "bg-[#163a24] text-[#f4d47c] border border-[#c9a66b]/55"
                                  : "bg-[#edf5ef] text-[#163a24]"
                          }`}
                        >
                          {post.status === "pending"
                            ? "Under Review"
                            : post.status === "rejected"
                              ? "Not Published"
                              : post.isAdminPost
                                ? "Admin Post"
                                : "Member Post"}
                        </span>
                      </header>

                      {post.status === "pending" && post.moderationNote && (
                        <p className="rounded-xl border border-[#e3c168]/70 bg-[#fffbeb] px-4 py-2 text-xs text-[#6b460b]">
                          {stripExternalUrls(post.moderationNote)}
                        </p>
                      )}

                      {post.status === "rejected" && post.moderationNote && (
                        <p className="rounded-xl border border-red-200 bg-red-50 px-4 py-2 text-xs text-red-800">
                          Steward note: {stripExternalUrls(post.moderationNote)}
                        </p>
                      )}

                      <p className="whitespace-pre-line text-sm leading-relaxed text-[#26382b]">
                        <LadoLinkedText text={post.content} />
                      </p>

                      {post.imageUrl && (
                        <div className="overflow-hidden rounded-2xl border border-[#e4dbc5] bg-white">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={post.imageUrl}
                            alt={`Community photo shared by ${stripExternalUrls(post.authorName)}`}
                            loading="lazy"
                            className="max-h-96 w-full object-contain"
                          />
                        </div>
                      )}

                      <div className="flex items-center gap-4 border-t border-[#efe7d3] pt-3">
                        <button
                          type="button"
                          onClick={() => handleToggleLike(post.id)}
                          disabled={togglingLikeId === post.id || (post.status !== undefined && post.status !== "approved")}
                          aria-pressed={post.viewerHasLiked}
                          className={`rounded-full px-4 py-1.5 text-xs font-bold transition disabled:opacity-50 ${
                            post.viewerHasLiked
                              ? "bg-[#163a24] text-[#fdf7e7]"
                              : "border border-[#d7ccb0] bg-white text-[#102a1b] hover:border-[#163a24]"
                          }`}
                        >
                          ♥ {post.viewerHasLiked ? "Liked" : "Like"} · {post.likesCount}
                        </button>
                        <span className="text-xs font-semibold text-[#515e52]">
                          💬 {post.commentsCount} {post.commentsCount === 1 ? "Comment" : "Comments"}
                        </span>
                        {(post.status === undefined || post.status === "approved") && (
                          <button
                            type="button"
                            onClick={() => void handleReportPost(post.id)}
                            disabled={reportingPostId === post.id || reportedIds.includes(post.id)}
                            className="ml-auto text-[11px] font-semibold text-[#7a6b52] hover:text-red-700 disabled:opacity-50"
                          >
                            {reportedIds.includes(post.id) ? "Reported" : "Report"}
                          </button>
                        )}
                      </div>

                      <div className="space-y-2.5 border-t border-[#efe7d3] pt-3">
                        {post.comments.map((comment) => (
                          <div
                            key={comment.id}
                            className="rounded-2xl bg-[#f9f4e7] px-4 py-2.5 text-xs text-[#26382b]"
                          >
                            <div className="flex items-center justify-between gap-2 mb-1">
                              <div className="flex items-center gap-2">
                                <strong className="text-[#102a1b]">
                                  {stripExternalUrls(comment.authorName)}
                                </strong>
                                {comment.status === "pending" && (
                                  <span className="rounded-full bg-[#fffbeb] px-2 py-0.5 text-[10px] font-bold text-[#9b6a16]">
                                    Awaiting Review
                                  </span>
                                )}
                              </div>
                              <span className="text-[11px] text-[#515e52]">
                                {formatDate(comment.createdAt)}
                              </span>
                            </div>
                            <p className="whitespace-pre-line leading-relaxed">
                              <LadoLinkedText text={comment.content} />
                            </p>
                          </div>
                        ))}

                        {(!post.status || post.status === "approved") && (
                        <div className="flex gap-2 pt-1">
                          <input
                            type="text"
                            maxLength={600}
                            value={commentDrafts[post.id] || ""}
                            onChange={(e) =>
                              setCommentDrafts((prev) => ({ ...prev, [post.id]: e.target.value }))
                            }
                            placeholder="Write a warm reply (links are automatically removed)..."
                            aria-label={`Comment on ${post.authorName}'s post`}
                            className="flex-1 rounded-full border border-[#d7ccb0] bg-white px-4 py-2 text-xs text-[#102a1b] outline-none focus:border-[#163a24]"
                          />
                          <button
                            type="button"
                            onClick={() => handleAddComment(post.id)}
                            disabled={
                              submittingCommentId === post.id ||
                              !(commentDrafts[post.id] || "").trim()
                            }
                            className="rounded-full bg-[#163a24] px-4 py-2 text-xs font-bold text-[#fdf7e7] disabled:opacity-50"
                          >
                            {submittingCommentId === post.id ? "Submitting..." : "Reply"}
                          </button>
                        </div>
                        )}
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </>
          ) : (
            <section className="space-y-6">
              <div>
                <span className="text-xs font-extrabold uppercase tracking-[0.2em] text-[#8a5e19]">
                  Household Voices
                </span>
                <h2 className="mt-1 font-serif text-3xl font-bold text-[#123320]">
                  Verified Customer Reviews
                </h2>
              </div>

              {loadingReviews ? (
                <div className="py-12 text-center text-sm text-[#515e52]">
                  Loading verified reviews...
                </div>
              ) : reviews.length === 0 ? (
                <div className="lado-heritage-card p-10 text-center">
                  <p className="text-sm text-[#515e52]">
                    No verified reviews have been published yet.
                  </p>
                </div>
              ) : (
                <div className="grid gap-6 md:grid-cols-2">
                  {reviews.map((rev) => (
                    <article
                      key={rev.id}
                      className="lado-heritage-card p-6 space-y-3"
                    >
                      <div className="flex items-center justify-between text-xs font-bold text-[#8a5e19]">
                        <span>{"★".repeat(Math.max(1, Math.min(5, rev.rating)))}</span>
                        <span>{rev.product_name || "Lado Organics"}</span>
                      </div>
                      <p className="text-sm leading-relaxed text-[#26382b]">
                        &ldquo;{stripExternalUrls(rev.comment)}&rdquo;
                      </p>
                      <p className="text-xs font-bold text-[#102a1b]">
                        — {stripExternalUrls(rev.author_name)}
                      </p>
                    </article>
                  ))}
                </div>
              )}
            </section>
          )}
        </div>
      </div>
    </main>
  );
}
