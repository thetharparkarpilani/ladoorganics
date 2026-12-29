"use client";

import React from "react";
import Link from "next/link";
import LadoLinkedText from "@/components/LadoLinkedText";
import {
  LADO_INTERNAL_DESTINATIONS,
  auditSeoAndLinks,
  autoInsertLadoLinks,
  sanitizeKeepLadoLinks,
} from "@/lib/lado-internal-links";

export type FaqItem = { q: string; a: string };
export type ArtifactCard = {
  kind: "blog" | "community" | "social" | "link" | "approval";
  title: string;
  preview: string;
  runId?: string;
  blogId?: string;
  communityPostId?: string;
  slug?: string;
  authorName?: string;
  contentMd?: string;
  seoTitle?: string;
  seoDescription?: string;
  faqs?: FaqItem[];
  href?: string;
  voiceScore?: number;
  status?: "draft" | "published";
  meta?: string;
};

export type BlogEditState = {
  title: string;
  slug: string;
  authorName: string;
  excerpt: string;
  seoTitle: string;
  seoDescription: string;
  contentMd: string;
  faqs: FaqItem[];
};

function renderMarkdownPreview(md: string): React.ReactNode {
  const blocks = (md || "").replace(/\r\n/g, "\n").split(/\n{2,}/).map((b) => b.trim()).filter(Boolean);
  return blocks.map((block, idx) => {
    if (block.startsWith("### ")) return <h4 key={idx} className="mt-3 font-serif text-sm font-semibold">{block.slice(4)}</h4>;
    if (block.startsWith("## ") || block.startsWith("# ")) return <h3 key={idx} className="mt-4 font-serif text-base font-semibold">{block.replace(/^#{1,2}\s+/, "")}</h3>;
    const lines = block.split("\n").map((l) => l.trim()).filter(Boolean);
    if (lines.every((l) => /^[-*]\s+/.test(l))) {
      return (
        <ul key={idx} className="mt-2 list-disc space-y-1 pl-5 text-xs leading-relaxed">
          {lines.map((line, i) => (
            <li key={i}>
              <LadoLinkedText text={line.replace(/^[-*]\s+/, "")} linkClassName="font-semibold text-emerald-300 underline decoration-amber-300/60 underline-offset-2" />
            </li>
          ))}
        </ul>
      );
    }
    return (
      <p key={idx} className="mt-2 text-xs leading-6 opacity-90">
        <LadoLinkedText text={block} linkClassName="font-semibold text-emerald-300 underline decoration-amber-300/60 underline-offset-2" />
      </p>
    );
  });
}

type Props = {
  art: ArtifactCard;
  cardKey: string;
  isOwner: boolean;
  liveUrl?: string;
  acting: boolean;
  loadingDraft: boolean;
  currentPreview: string;
  currentPanel: "closed" | "read" | "edit";
  blogDraft?: BlogEditState;
  isBlogDirty: boolean;
  onTogglePanel: (target: "read" | "edit") => void;
  onUpdateBlog: (patch: Partial<BlogEditState>) => void;
  onSaveBlog: () => void;
  onPublishBlog: () => void;
  onChangeCommunity: (text: string) => void;
  onSaveMemberCommunity: () => void;
  onPublishCommunity: () => void;
  onHumanize: () => void;
  onDismiss: () => void;
  onCopy: (text: string) => void;
};

export default function AntigravityArtifactCard({
  art, isOwner, liveUrl, acting, loadingDraft, currentPreview, currentPanel,
  blogDraft, isBlogDirty, onTogglePanel, onUpdateBlog, onSaveBlog, onPublishBlog,
  onChangeCommunity, onSaveMemberCommunity, onPublishCommunity, onHumanize, onDismiss, onCopy,
}: Props) {
  const commAudit =
    art.kind === "community" && currentPanel === "edit"
      ? auditSeoAndLinks({ content: currentPreview, kind: "community" })
      : null;
  const blogAudit =
    art.kind === "blog" && blogDraft && currentPanel === "edit"
      ? auditSeoAndLinks({
          title: blogDraft.title,
          excerpt: blogDraft.excerpt,
          seoTitle: blogDraft.seoTitle,
          seoDescription: blogDraft.seoDescription,
          content: blogDraft.contentMd,
          kind: "blog",
        })
      : null;

  return (
    <article className="rounded-xl border border-[var(--ide-line)] bg-black/20 p-3.5 text-xs space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <strong className="text-sm">{blogDraft?.title || art.title}</strong>
          {art.meta && <span className="opacity-55">· {art.meta}</span>}
          {isBlogDirty && (
            <span className="rounded-full bg-amber-500/20 px-2 py-0.5 text-[10px] font-semibold text-amber-200">
              Unsaved edits
            </span>
          )}
        </div>
        {art.voiceScore !== undefined && (
          <span
            className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
              art.voiceScore >= 85 ? "bg-emerald-500/15 text-emerald-300" : "bg-amber-500/15 text-amber-200"
            }`}
          >
            Human voice {art.voiceScore}/100
          </span>
        )}
      </div>

      {currentPanel === "closed" && (
        <p className="whitespace-pre-line opacity-80 leading-relaxed line-clamp-4">
          {art.kind === "blog" ? (blogDraft?.excerpt || currentPreview) : (
            <LadoLinkedText text={currentPreview} linkClassName="font-semibold text-emerald-300 underline decoration-amber-300/60 underline-offset-2" />
          )}
        </p>
      )}

      {currentPanel === "read" && (
        <div className="max-h-[55vh] overflow-y-auto rounded-lg border border-[var(--ide-line)] bg-black/30 p-4 space-y-2">
          {loadingDraft ? (
            <p className="opacity-65">Loading full draft…</p>
          ) : art.kind === "blog" && blogDraft ? (
            <>
              <p className="text-[10px] uppercase tracking-wider text-amber-200/80">
                SEO Title: {blogDraft.seoTitle || blogDraft.title} · /blog/{blogDraft.slug}
              </p>
              {blogDraft.seoDescription && <p className="text-[11px] opacity-70 italic">{blogDraft.seoDescription}</p>}
              <div className="border-t border-[var(--ide-line)] pt-2">{renderMarkdownPreview(blogDraft.contentMd)}</div>
              {blogDraft.faqs.length > 0 && (
                <div className="border-t border-[var(--ide-line)] pt-3 space-y-1.5">
                  <p className="text-[10px] font-bold uppercase tracking-wider opacity-70">FAQs</p>
                  {blogDraft.faqs.map((f, fi) => (
                    <div key={fi} className="rounded-lg bg-white/5 p-2">
                      <p className="font-semibold">{f.q}</p>
                      <p className="mt-0.5 opacity-80">{f.a}</p>
                    </div>
                  ))}
                </div>
              )}
            </>
          ) : (
            <p className="whitespace-pre-line text-xs leading-6">
              <LadoLinkedText text={currentPreview} linkClassName="font-semibold text-emerald-300 underline decoration-amber-300/60 underline-offset-2" />
            </p>
          )}
        </div>
      )}

      {currentPanel === "edit" && art.kind === "blog" && (
        <div className="rounded-lg border border-amber-400/30 bg-black/30 p-3.5 space-y-3">
          {loadingDraft || !blogDraft ? (
            <p className="opacity-65">Loading blog editor…</p>
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-amber-200">
                  Edit Blog Draft Before Publishing
                </span>
                {blogAudit && (
                  <span className="rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-[10px] font-semibold text-emerald-200">
                    SEO {blogAudit.score}/100 · {blogAudit.internalLinks.length} Lado link(s)
                  </span>
                )}
              </div>

              <label className="block text-[11px] opacity-85">
                Title
                <input value={blogDraft.title} onChange={(e) => onUpdateBlog({ title: e.target.value })} className="mt-1 w-full rounded-lg border border-[var(--ide-line)] bg-black/40 px-2.5 py-1.5 text-xs" />
              </label>

              <div className="grid gap-2 sm:grid-cols-2">
                <label className="block text-[11px] opacity-85">
                  SEO Title ({blogDraft.seoTitle.length}/65)
                  <input value={blogDraft.seoTitle} onChange={(e) => onUpdateBlog({ seoTitle: e.target.value })} className="mt-1 w-full rounded-lg border border-[var(--ide-line)] bg-black/40 px-2.5 py-1.5 text-xs" />
                </label>
                <label className="block text-[11px] opacity-85">
                  SEO Description ({blogDraft.seoDescription.length}/160)
                  <input value={blogDraft.seoDescription} onChange={(e) => onUpdateBlog({ seoDescription: e.target.value })} className="mt-1 w-full rounded-lg border border-[var(--ide-line)] bg-black/40 px-2.5 py-1.5 text-xs" />
                </label>
              </div>

              <label className="block text-[11px] opacity-85">
                Excerpt
                <textarea rows={2} value={blogDraft.excerpt} onChange={(e) => onUpdateBlog({ excerpt: e.target.value })} className="mt-1 w-full rounded-lg border border-[var(--ide-line)] bg-black/40 px-2.5 py-1.5 text-xs" />
              </label>

              <div className="space-y-1.5 rounded-lg border border-[var(--ide-line)] bg-white/5 p-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[10px] font-bold uppercase tracking-wider opacity-75">
                    Insert Lado Links Only (external links stripped)
                  </span>
                  <button
                    type="button"
                    onClick={() => onUpdateBlog({ contentMd: sanitizeKeepLadoLinks(autoInsertLadoLinks(blogDraft.contentMd, 5)) })}
                    className="rounded-full bg-emerald-500/20 px-2.5 py-0.5 text-[10px] font-semibold text-emerald-200 hover:bg-emerald-500/30"
                  >
                    Auto-Link Lado Pages
                  </button>
                </div>
                <div className="flex flex-wrap gap-1">
                  {LADO_INTERNAL_DESTINATIONS.slice(0, 10).map((d) => (
                    <button
                      key={d.href}
                      type="button"
                      onClick={() => onUpdateBlog({ contentMd: `${blogDraft.contentMd.trimEnd()} [${d.label}](${d.href})` })}
                      className="rounded-full border border-[var(--ide-line)] px-2 py-0.5 text-[10px] hover:border-amber-300/60"
                    >
                      + {d.shortLabel}
                    </button>
                  ))}
                </div>
              </div>

              <label className="block text-[11px] opacity-85">
                Full Article Content (Markdown)
                <textarea rows={12} value={blogDraft.contentMd} onChange={(e) => onUpdateBlog({ contentMd: e.target.value })} className="mt-1 w-full rounded-lg border border-[var(--ide-line)] bg-black/40 p-2.5 font-mono text-[11px] leading-5" />
              </label>

              {blogAudit && blogAudit.suggestedKeywords.length > 0 && (
                <div className="space-y-1">
                  <span className="text-[10px] font-bold uppercase tracking-wider opacity-65">Click to add SEO words:</span>
                  <div className="flex flex-wrap gap-1">
                    {blogAudit.suggestedKeywords.map((kw) => (
                      <button
                        key={kw}
                        type="button"
                        onClick={() => onUpdateBlog({ contentMd: `${blogDraft.contentMd.trimEnd()} ${kw}` })}
                        className="rounded-full border border-[var(--ide-line)] px-2 py-0.5 text-[10px] hover:border-emerald-300/60"
                      >
                        + {kw}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div className="flex flex-wrap items-center gap-2 pt-1">
                {art.blogId && (
                  <button type="button" disabled={acting} onClick={onSaveBlog} className="admin-btn-secondary">
                    {acting ? "Saving…" : "Save Draft"}
                  </button>
                )}
                {art.blogId && (
                  <Link href={`/admin/blogs?edit=${encodeURIComponent(art.blogId)}`} className="text-[11px] underline opacity-80 hover:opacity-100">
                    Open Full SEO Studio ↗
                  </Link>
                )}
              </div>
            </>
          )}
        </div>
      )}

      {currentPanel === "edit" && art.kind === "community" && (
        <div className="rounded-lg border border-amber-400/30 bg-black/30 p-3.5 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-amber-200">
              Edit Community Post ({currentPreview.length}/1500)
            </span>
            {commAudit && (
              <span className="rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-[10px] font-semibold text-emerald-200">
                SEO {commAudit.score}/100 · {commAudit.internalLinks.length} Lado link(s)
              </span>
            )}
          </div>

          <div className="space-y-1.5 rounded-lg border border-[var(--ide-line)] bg-white/5 p-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[10px] font-bold uppercase tracking-wider opacity-75">Insert Lado Links Only</span>
              <button
                type="button"
                onClick={() => onChangeCommunity(sanitizeKeepLadoLinks(autoInsertLadoLinks(currentPreview, 3)))}
                className="rounded-full bg-emerald-500/20 px-2.5 py-0.5 text-[10px] font-semibold text-emerald-200"
              >
                Auto-Link Lado Pages
              </button>
            </div>
            <div className="flex flex-wrap gap-1">
              {LADO_INTERNAL_DESTINATIONS.slice(0, 10).map((d) => (
                <button
                  key={d.href}
                  type="button"
                  onClick={() => onChangeCommunity(`${currentPreview.trimEnd()} [${d.label}](${d.href})`)}
                  className="rounded-full border border-[var(--ide-line)] px-2 py-0.5 text-[10px] hover:border-amber-300/60"
                >
                  + {d.shortLabel}
                </button>
              ))}
            </div>
          </div>

          <textarea rows={6} maxLength={1500} value={currentPreview} onChange={(e) => onChangeCommunity(e.target.value)} className="w-full rounded-lg border border-[var(--ide-line)] bg-black/40 p-2.5 text-xs leading-5" />

          {commAudit && commAudit.suggestedKeywords.length > 0 && (
            <div className="flex flex-wrap gap-1">
              {commAudit.suggestedKeywords.map((kw) => (
                <button
                  key={kw}
                  type="button"
                  onClick={() => onChangeCommunity(`${currentPreview.trimEnd()} ${kw}`)}
                  className="rounded-full border border-[var(--ide-line)] px-2 py-0.5 text-[10px] hover:border-emerald-300/60"
                >
                  + {kw}
                </button>
              ))}
            </div>
          )}

          <div className="rounded-lg bg-white/5 p-2 text-[11px]">
            <span className="opacity-55 block mb-1">Live preview:</span>
            <LadoLinkedText text={currentPreview} linkClassName="font-semibold text-emerald-300 underline decoration-amber-300/60 underline-offset-2" />
          </div>

          {art.communityPostId && !art.runId && (
            <button type="button" disabled={acting} onClick={onSaveMemberCommunity} className="admin-btn-secondary">
              Save Changes
            </button>
          )}
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2 pt-1">
        {liveUrl ? (
          <Link href={liveUrl} target="_blank" className="admin-btn-primary">View Live ↗</Link>
        ) : art.kind === "link" && art.href ? (
          <Link href={art.href} className="admin-btn-secondary">Open →</Link>
        ) : (
          <>
            {(art.kind === "blog" || art.kind === "community") && (
              <>
                <button type="button" onClick={() => onTogglePanel("read")} className={currentPanel === "read" ? "admin-btn-primary" : "admin-btn-secondary"}>
                  {currentPanel === "read" ? "Hide Reader" : "Read Full"}
                </button>
                <button type="button" onClick={() => onTogglePanel("edit")} className={currentPanel === "edit" ? "admin-btn-primary" : "admin-btn-secondary"}>
                  {currentPanel === "edit" ? "Close Editor" : "Edit & SEO"}
                </button>
              </>
            )}
            {isOwner && art.kind === "blog" && art.blogId && (
              <button type="button" disabled={acting} onClick={onPublishBlog} className="admin-btn-primary">
                {acting ? "Publishing…" : isBlogDirty ? "Save & Publish to /blog" : "Publish to /blog"}
              </button>
            )}
            {isOwner && art.kind === "community" && (art.runId || art.communityPostId) && (
              <button type="button" disabled={acting} onClick={onPublishCommunity} className="admin-btn-primary">
                {acting ? "Publishing…" : art.communityPostId && !art.runId ? "Approve & Publish" : "Publish to /community"}
              </button>
            )}
            {isOwner && (art.kind === "community" || art.kind === "blog") && (
              <button type="button" disabled={acting} onClick={onHumanize} className="admin-btn-secondary">
                Make more human
              </button>
            )}
            {isOwner && art.runId && (art.kind === "blog" || art.kind === "community" || art.kind === "approval") && (
              <button type="button" disabled={acting} onClick={onDismiss} className="admin-btn-secondary">
                Dismiss
              </button>
            )}
            <button type="button" onClick={() => onCopy(art.kind === "blog" && blogDraft ? blogDraft.contentMd : currentPreview)} className="admin-btn-secondary">
              Copy
            </button>
          </>
        )}
      </div>
    </article>
  );
}
