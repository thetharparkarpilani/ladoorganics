import { cache, type ReactNode } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { db } from "@/lib/db";
import {
  LADO_INTERNAL_DESTINATIONS,
  LADO_SEO_KEYWORDS,
  normalizeToLadoRelativePath,
  sanitizeKeepLadoLinks,
} from "@/lib/lado-internal-links";
import { buildConnectCardImageUrl } from "@/lib/connect-card";
import { SITE_URL } from "@/lib/seo-metadata";

export const revalidate = 60;
export const dynamicParams = true;

export async function generateStaticParams() {
  try {
    const res = await db.query(
      "SELECT slug FROM public.blog_posts WHERE status = 'published' ORDER BY published_at DESC NULLS LAST LIMIT 50"
    );
    return res.rows.map((r) => ({ slug: String(r.slug) })).filter((r) => r.slug.length > 0);
  } catch {
    return [];
  }
}

type FaqItem = { q: string; a: string };
type SourceItem = { title: string; url: string };
type BlogPost = {
  id: string;
  slug: string;
  title: string;
  excerpt: string;
  content_md: string;
  seo_title: string;
  seo_description: string;
  faq_json: FaqItem[];
  sources_json: SourceItem[];
  author_name: string;
  published_at: string | null;
  updated_at: string;
};

// null: no published post with this slug. undefined: database unavailable.
const loadPost = cache(async function loadPost(slug: string): Promise<BlogPost | null | undefined> {
  try {
    const r = await db.query(
      `SELECT id::text, slug, title, excerpt, content_md, seo_title, seo_description,
              faq_json, sources_json, author_name, published_at, updated_at
         FROM public.blog_posts
        WHERE slug = $1 AND status = 'published'
        LIMIT 1`,
      [slug]
    );
    return (r.rows[0] as BlogPost) || null;
  } catch {
    return undefined;
  }
});

function toIso(value: unknown): string | undefined {
  if (!value) return undefined;
  const dt = new Date(String(value));
  return Number.isNaN(dt.getTime()) ? undefined : dt.toISOString();
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const post = await loadPost(slug);
  if (post === null) return { title: "Article not found | Lado Organics", robots: { index: false, follow: true } };
  if (post === undefined) return { title: "Blog | Lado Organics" };
  const title = post.seo_title || post.title;
  const description = post.seo_description || post.excerpt;
  const url = `${SITE_URL}/blog/${post.slug}`;
  const ogImage = buildConnectCardImageUrl({
    title: post.title.slice(0, 68),
    subtitle: (description || "From Lado Organics, Pilani, Rajasthan").slice(0, 110),
    tag: "LADO ORGANICS BLOG",
    path: `/blog/${post.slug}`,
  });
  const publishedIso = toIso(post.published_at) || toIso(post.updated_at);
  const modifiedIso = toIso(post.updated_at);
  return {
    title,
    description,
    robots: { index: true, follow: true, googleBot: { index: true, follow: true, "max-snippet": -1, "max-image-preview": "large" } },
    alternates: { canonical: `/blog/${post.slug}` },
    openGraph: {
      title,
      description,
      url,
      siteName: "Lado Organics",
      locale: "en_IN",
      type: "article",
      ...(publishedIso ? { publishedTime: publishedIso } : {}),
      ...(modifiedIso ? { modifiedTime: modifiedIso } : {}),
      images: [{ url: ogImage, width: 1200, height: 630, alt: title }],
    },
    twitter: {
      card: "summary_large_image",
      site: "@ladoorganics",
      title,
      description,
      images: [ogImage],
    },
  };
}

function renderInlineSafe(text: string): ReactNode[] {
  const safeText = sanitizeKeepLadoLinks(text);
  const nodes: ReactNode[] = [];
  const tokenRe = /\[([^\]]+)\]\(([^)]+)\)|\*\*([^*]+)\*\*|(https?:\/\/(?:www\.)?ladoorganics\.in(?:\/[^\s<>"'`)\]]*)?|(?:www\.)?ladoorganics\.in\/[^\s<>"'`)\]]*)/gi;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let key = 0;
  while ((match = tokenRe.exec(safeText)) !== null) {
    if (match.index > lastIndex) {
      nodes.push(safeText.slice(lastIndex, match.index));
    }
    if (match[1] && match[2]) {
      const safePath = normalizeToLadoRelativePath(match[2].trim());
      if (safePath) {
        nodes.push(
          <Link key={key++} href={safePath} className="font-medium text-[#14532d] underline decoration-[#c9a66b] underline-offset-2 hover:text-[#8a5e19]">
            {match[1]}
          </Link>
        );
      } else {
        // External links are strictly non-clickable so readers remain on ladoorganics.in.
        nodes.push(match[1]);
      }
    } else if (match[3]) {
      nodes.push(<strong key={key++}>{match[3]}</strong>);
    } else if (match[4]) {
      const rawUrl = match[4].replace(/[.,!?;:]+$/, "");
      const trailing = match[4].slice(rawUrl.length);
      const safePath = normalizeToLadoRelativePath(rawUrl);
      if (safePath) {
        const dest = LADO_INTERNAL_DESTINATIONS.find((d) => d.href === safePath);
        nodes.push(
          <Link key={key++} href={safePath} className="font-medium text-[#14532d] underline decoration-[#c9a66b] underline-offset-2 hover:text-[#8a5e19]">
            {dest ? dest.label : rawUrl.replace(/^https?:\/\//i, "")}
          </Link>
        );
        if (trailing) nodes.push(trailing);
      } else {
        nodes.push(match[4]);
      }
    }
    lastIndex = match.index + match[0].length;
  }
  if (lastIndex < safeText.length) nodes.push(safeText.slice(lastIndex));
  return nodes;
}

function renderSafeMarkdown(md: string) {
  const normalized = md.replace(/\r\n/g, "\n");
  const blocks = normalized.split(/\n{2,}/).map((b) => b.trim()).filter(Boolean);
  return blocks.map((block, idx) => {
    const lines = block.split("\n").map((l) => l.trim()).filter(Boolean);
    if (lines.length > 1 && lines[0].startsWith("#")) {
      const heading = lines[0].replace(/^#{1,3}\s+/, "");
      const rest = lines.slice(1).join(" ");
      return (
        <div key={idx}>
          <h2 className="mt-9 font-serif text-2xl font-semibold text-[#102a1b]">{heading}</h2>
          <p className="mt-3 text-base leading-8 text-[#2d3d31]">{renderInlineSafe(rest)}</p>
        </div>
      );
    }
    if (block.startsWith("### ")) {
      return (
        <h3 key={idx} className="mt-7 font-serif text-xl font-semibold text-[#102a1b]">
          {block.slice(4)}
        </h3>
      );
    }
    if (block.startsWith("## ")) {
      return (
        <h2 key={idx} className="mt-9 font-serif text-2xl font-semibold text-[#102a1b]">
          {block.slice(3)}
        </h2>
      );
    }
    if (block.startsWith("# ")) {
      return (
        <h2 key={idx} className="mt-9 font-serif text-2xl font-semibold text-[#102a1b]">
          {block.slice(2)}
        </h2>
      );
    }
    if (lines.every((l) => /^[-*]\s+/.test(l))) {
      return (
        <ul key={idx} className="mt-4 list-disc space-y-2 pl-6 text-base leading-relaxed text-[#2d3d31]">
          {lines.map((line, li) => (
            <li key={li}>{renderInlineSafe(line.replace(/^[-*]\s+/, ""))}</li>
          ))}
        </ul>
      );
    }
    if (lines.every((l) => /^\d+\.\s+/.test(l))) {
      return (
        <ol key={idx} className="mt-4 list-decimal space-y-2 pl-6 text-base leading-relaxed text-[#2d3d31]">
          {lines.map((line, li) => (
            <li key={li}>{renderInlineSafe(line.replace(/^\d+\.\s+/, ""))}</li>
          ))}
        </ol>
      );
    }
    if (lines.every((l) => /^>\s?/.test(l))) {
      return (
        <blockquote key={idx} className="mt-4 rounded-r-xl border-l-4 border-[#c9a66b] bg-[#fbf5e6]/70 px-4 py-3 text-base italic leading-relaxed text-[#24392c]">
          {renderInlineSafe(lines.map((l) => l.replace(/^>\s?/, "")).join(" "))}
        </blockquote>
      );
    }
    return (
      <p key={idx} className="mt-4 text-base leading-8 text-[#2d3d31]">
        {renderInlineSafe(block)}
      </p>
    );
  });
}

export default async function BlogArticlePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const post = await loadPost(slug);
  if (post === null) notFound();
  if (post === undefined) {
    return (
      <main className="mx-auto max-w-2xl px-6 py-24 text-center">
        <h1 className="font-serif text-3xl font-bold text-[#123320]">Article temporarily unavailable</h1>
        <p className="mt-3 text-sm text-[#4a5a4e]">Please refresh in a moment or return to the Lado Organics blog.</p>
        <Link href="/blog" className="mt-6 inline-flex rounded-full bg-[#123320] px-6 py-3 text-xs font-bold text-[#faf4e6]">Back to Blog</Link>
      </main>
    );
  }

  const faqs = Array.isArray(post.faq_json) ? post.faq_json.filter((f) => f?.q && f?.a) : [];
  const sources = Array.isArray(post.sources_json)
    ? post.sources_json.filter((s) => s?.url && /^https?:\/\//i.test(s.url))
    : [];

  const articleUrl = `${SITE_URL}/blog/${post.slug}`;
  const ogImageAbsolute = new URL(
    buildConnectCardImageUrl({
      title: post.title.slice(0, 68),
      subtitle: (post.seo_description || post.excerpt || "From Lado Organics, Pilani").slice(0, 110),
      tag: "LADO ORGANICS BLOG",
      path: `/blog/${post.slug}`,
    }),
    SITE_URL
  ).toString();
  const wordCount = post.content_md.trim().split(/\s+/).filter(Boolean).length;
  const readMins = Math.max(1, Math.round(wordCount / 200));
  const combinedLower = `${post.title} ${post.excerpt} ${post.content_md}`.toLowerCase();
  const matchedKeywords = LADO_SEO_KEYWORDS.filter((kw) => combinedLower.includes(kw.toLowerCase()));
  const publishedIso = toIso(post.published_at) || toIso(post.updated_at);
  const modifiedIso = toIso(post.updated_at);
  const jsonLd: Array<Record<string, unknown>> = [
    {
      "@context": "https://schema.org",
      "@type": "BlogPosting",
      headline: post.title,
      description: post.seo_description || post.excerpt,
      url: articleUrl,
      inLanguage: "en-IN",
      wordCount,
      ...(matchedKeywords.length ? { keywords: matchedKeywords.join(", ") } : {}),
      image: ogImageAbsolute,
      mainEntityOfPage: { "@type": "WebPage", "@id": articleUrl },
      author: { "@type": "Organization", name: post.author_name || "Lado Organics Farm", url: SITE_URL },
      publisher: { "@id": `${SITE_URL}/#organization` },
      datePublished: publishedIso,
      dateModified: modifiedIso,
    },
    {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Home", item: `${SITE_URL}/` },
        { "@type": "ListItem", position: 2, name: "Blog", item: `${SITE_URL}/blog` },
        { "@type": "ListItem", position: 3, name: post.title, item: articleUrl },
      ],
    },
  ];
  if (faqs.length) {
    jsonLd.push({
      "@context": "https://schema.org",
      "@type": "FAQPage",
      mainEntity: faqs.map((item) => ({
        "@type": "Question",
        name: item.q,
        acceptedAnswer: { "@type": "Answer", text: item.a },
      })),
    });
  }

  return (
    <main className="lado-knowledge-page min-h-screen px-4 py-12 sm:px-6 lg:px-10">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c"),
        }}
      />
      <article className="mx-auto max-w-3xl rounded-[2rem] border border-[#d8b45c]/35 bg-[#fffdf7] p-7 text-[#102a1b] shadow-sm sm:p-12">
        <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-2 text-xs font-bold uppercase tracking-[0.14em] text-[#8a5e19]">
          <Link href="/" className="hover:underline">Home</Link>
          <span aria-hidden="true">/</span>
          <Link href="/blog" className="hover:underline">Blog</Link>
          <span aria-hidden="true">/</span>
          <span className="text-[#4f5c50] truncate max-w-[240px]" aria-current="page">{post.title}</span>
        </nav>
        <h1 className="mt-4 font-serif text-3xl font-semibold leading-tight text-[#102a1b] sm:text-4xl">
          {post.title}
        </h1>
        <p className="mt-3 text-xs font-bold uppercase tracking-[0.14em] text-[#4f5c50]">
          {post.author_name || "Lado Organics Farm"}
          {post.published_at
            ? ` · ${new Date(post.published_at).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" })}`
            : ""}
          {` · ${readMins} min read`}
        </p>

        {post.excerpt && (
          <p className="mt-6 rounded-2xl border border-[#d8b45c]/30 bg-[#fbf5e6] p-5 text-base leading-relaxed text-[#24392c]">
            {post.excerpt}
          </p>
        )}

        <div className="mt-6">{renderSafeMarkdown(post.content_md)}</div>

        {faqs.length > 0 && (
          <section className="mt-10 border-t border-[#d8b45c]/30 pt-8">
            <h2 className="font-serif text-2xl font-semibold">Frequently Asked Questions</h2>
            <dl className="mt-4 space-y-4">
              {faqs.map((faq, idx) => (
                <div key={idx} className="rounded-2xl border border-[#d8b45c]/25 bg-[#fbf5e6]/60 p-4">
                  <dt className="font-semibold text-[#102a1b]">{faq.q}</dt>
                  <dd className="mt-2 text-sm leading-relaxed text-[#3a4a3e]">{faq.a}</dd>
                </div>
              ))}
            </dl>
          </section>
        )}

        {sources.length > 0 && (
          <section className="mt-10 border-t border-[#d8b45c]/30 pt-6">
            <h2 className="text-xs font-extrabold uppercase tracking-[0.18em] text-[#8a5e19]">
              Research Notes
            </h2>
            <ul className="mt-3 space-y-1.5 text-sm text-[#3a4a3e]">
              {sources.map((src, idx) => {
                let host = "";
                try { host = new URL(src.url).hostname.replace(/^www\./, ""); } catch { host = ""; }
                return (
                  <li key={idx}>
                    {src.title || host || "Reference"}
                    {host ? <span className="ml-1.5 text-xs text-[#6a776b]">({host})</span> : null}
                  </li>
                );
              })}
            </ul>
          </section>
        )}

        <section className="mt-10 border-t border-[#d8b45c]/30 pt-7">
          <h2 className="text-xs font-extrabold uppercase tracking-[0.18em] text-[#8a5e19]">
            Explore Lado Organics
          </h2>
          <div className="mt-3 flex flex-wrap gap-2">
            {LADO_INTERNAL_DESTINATIONS.filter((d) => d.href !== "/community").map((dest) => (
              <Link
                key={dest.href}
                href={dest.href}
                className="rounded-full border border-[#d8b45c]/50 bg-[#fbf5e6] px-3.5 py-1.5 text-xs font-semibold text-[#123320] transition hover:border-[#14532d] hover:bg-[#edf5ef]"
              >
                {dest.label} →
              </Link>
            ))}
          </div>
        </section>

        <section className="mt-12 rounded-3xl border border-[#d8b45c]/40 bg-[#0f2d1b] p-7 text-[#faf4e6] sm:p-8">
          <p className="text-xs font-extrabold uppercase tracking-[0.18em] text-[#f4d47c]">
            Lado Organics · Direct From Our Farm
          </p>
          <h2 className="mt-2 font-serif text-2xl font-semibold text-[#fffdf7]">
            Ready to experience Pilani purity?
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-[#faf4e6]/85">
            Explore our small-batch A2 Bilona Ghee, zero-charcoal Tharparkar Dhoop, and pure Kechua Khad.
          </p>
          <div className="mt-5 flex flex-wrap gap-3">
            <Link href="/store" className="lado-cine-btn-gold">
              Shop Now →
            </Link>
            <Link href="/blog" className="lado-cine-btn-glass">
              More Blog Articles
            </Link>
          </div>
        </section>
      </article>
    </main>
  );
}
