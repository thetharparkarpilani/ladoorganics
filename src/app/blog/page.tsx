import Link from "next/link";
import type { Metadata } from "next";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Blog & Farm Journal | Lado Organics Pilani",
  description:
    "Farm journals, A2 Bilona ghee guides, Tharparkar heritage stories, rural eco-stays, and research-backed articles from Lado Organics in Pilani, Rajasthan.",
  keywords: [
    "Lado Organics blog",
    "A2 Bilona ghee guide",
    "Tharparkar cow Pilani",
    "Pilani farm stay",
    "Rajasthan organic farm journal",
    "natural vermicompost India",
    "zero charcoal dhoop",
  ],
  robots: { index: true, follow: true, googleBot: { index: true, follow: true, "max-snippet": -1, "max-image-preview": "large" } },
  alternates: { canonical: "/blog" },
  openGraph: {
    title: "Blog & Farm Journal | Lado Organics Pilani",
    description:
      "Farm journals, A2 Bilona ghee guides, Tharparkar heritage stories, and research-backed articles from Lado Organics in Pilani, Rajasthan.",
    url: "https://ladoorganics.in/blog",
    siteName: "Lado Organics",
    type: "website",
    images: [{ url: "/connect-card.png?title=Lado+Organics", width: 1200, height: 630, alt: "Lado Organics Blog" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "Blog & Farm Journal | Lado Organics Pilani",
    description:
      "Farm journals, A2 Bilona ghee guides, Tharparkar heritage stories, and research-backed articles from Lado Organics in Pilani, Rajasthan.",
    images: ["/connect-card.png?title=Lado+Organics"],
  },
};

type BlogSummary = {
  id: string;
  slug: string;
  title: string;
  excerpt: string;
  content_md: string;
  published_at: string | null;
  author_name: string;
};

function readTimeLabel(content: string): string {
  const words = (content || "").trim().split(/\s+/).filter(Boolean).length;
  const mins = Math.max(1, Math.round(words / 200));
  return `${mins} min read`;
}

async function loadPublishedPosts(): Promise<BlogSummary[]> {
  try {
    const r = await db.query(
      `SELECT id::text, slug, title, excerpt, content_md, published_at, author_name
         FROM public.blog_posts
        WHERE status = 'published'
        ORDER BY published_at DESC NULLS LAST, created_at DESC
        LIMIT 30`
    );
    return r.rows as BlogSummary[];
  } catch {
    return [];
  }
}

export default async function BlogIndexPage() {
  const posts = await loadPublishedPosts();
  const blogJsonLd = [
    {
      "@context": "https://schema.org",
      "@type": "Blog",
      name: "Lado Organics Blog & Farm Journal",
      description:
        "A2 Bilona ghee guides, Tharparkar heritage stories, and rural living essays from Pilani, Rajasthan.",
      url: "https://ladoorganics.in/blog",
      inLanguage: "en-IN",
      publisher: { "@id": "https://ladoorganics.in/#organization" },
      blogPost: posts.map((post) => ({
        "@type": "BlogPosting",
        headline: post.title,
        description: post.excerpt,
        url: `https://ladoorganics.in/blog/${post.slug}`,
        ...(post.published_at ? { datePublished: post.published_at } : {}),
      })),
    },
    {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Home", item: "https://ladoorganics.in/" },
        { "@type": "ListItem", position: 2, name: "Blog", item: "https://ladoorganics.in/blog" },
      ],
    },
  ];

  return (
    <main className="lado-knowledge-page min-h-screen px-4 py-12 sm:px-6 lg:px-10">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(blogJsonLd).replace(/</g, "\\u003c"),
        }}
      />
      <div className="mx-auto max-w-5xl space-y-10">
        <header className="lado-heritage-hero rounded-[2rem] border p-8 text-[#faf4e6] sm:p-12">
          <p className="text-[11px] font-extrabold uppercase tracking-[0.22em] text-[#f4d47c]">
            Lado Organics · Pilani Blog
          </p>
          <h1 className="mt-3 font-serif text-3xl font-semibold leading-tight sm:text-5xl">
            Stories, craft guides &amp; living-farm notes
          </h1>
          <p className="mt-4 max-w-2xl text-sm leading-relaxed text-[#faf4e6]/90 sm:text-base">
            Practical reading on traditional wooden Bilona A2 ghee, zero-charcoal sacred care,
            organic vermicompost soil, and Tharparkar heritage in Pilani, Rajasthan.
          </p>
          <div className="mt-7 flex flex-wrap gap-3">
            <Link href="/store" className="lado-cine-btn-gold">
              Shop Farm Products →
            </Link>
            <Link href="/knowledge" className="lado-cine-btn-glass">
              Knowledge Hub
            </Link>
          </div>
        </header>

        {posts.length === 0 ? (
          <section className="rounded-3xl border border-[#d8b45c]/35 bg-[#fffdf7] p-10 text-center text-[#102a1b] shadow-sm">
            <h2 className="font-serif text-2xl font-medium">Read our Pilani farm guides</h2>
            <p className="mx-auto mt-3 max-w-lg text-sm leading-relaxed text-[#4f5c50]">
              New blog articles are published regularly. While you are here, explore our handcrafted
              Bilona ghee, dhoop, and farm care collection.
            </p>
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              <Link href="/store" className="lado-cine-btn-forest">
                Shop Collection →
              </Link>
              <Link href="/knowledge" className="lado-cine-btn-forest-outline">
                Open Knowledge Hub
              </Link>
            </div>
          </section>
        ) : (
          <section aria-label="Published blog articles" className="grid gap-6 md:grid-cols-2">
            {posts.map((post) => (
              <Link
                key={post.id}
                href={`/blog/${post.slug}`}
                className="group flex flex-col justify-between rounded-3xl border border-[#d8b45c]/40 bg-[#fffdf7] p-7 text-[#102a1b] shadow-sm transition hover:-translate-y-1 hover:border-[#8a5e19] hover:shadow-lg"
              >
                <div>
                  <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#8a5e19]">
                    {post.published_at
                      ? new Date(post.published_at).toLocaleDateString("en-IN", {
                          day: "numeric",
                          month: "short",
                          year: "numeric",
                        })
                      : "Published"}
                    {" · "}
                    {readTimeLabel(post.content_md)}
                  </p>
                  <h2 className="mt-3 font-serif text-2xl font-semibold leading-snug text-[#102a1b] transition group-hover:text-[#14532d]">
                    {post.title}
                  </h2>
                  {post.excerpt && (
                    <p className="mt-3 text-sm leading-relaxed text-[#425245] sm:text-[15px]">
                      {post.excerpt}
                    </p>
                  )}
                </div>
                <div className="mt-7 flex items-center justify-between gap-3">
                  <span className="lado-cine-btn-forest">
                    Read Article →
                  </span>
                  <span className="text-xs font-medium text-[#5c6b5e]">
                    {post.author_name || "Lado Organics Farm"}
                  </span>
                </div>
              </Link>
            ))}
          </section>
        )}

        <section className="rounded-3xl border border-[#d8b45c]/40 bg-[#0f2d1b] p-8 text-[#faf4e6] shadow-md sm:flex sm:items-center sm:justify-between sm:gap-6 sm:p-10">
          <div>
            <p className="text-xs font-extrabold uppercase tracking-[0.18em] text-[#f4d47c]">
              Direct from Pilani, Rajasthan
            </p>
            <h2 className="mt-2 font-serif text-2xl font-semibold sm:text-3xl">
              Bring pure Lado Organics home
            </h2>
            <p className="mt-2 max-w-xl text-sm text-[#faf4e6]/85">
              Small-batch A2 Bilona Ghee, zero-charcoal Tharparkar Dhoop, and pure Kechua Khad.
            </p>
          </div>
          <div className="mt-5 shrink-0 sm:mt-0">
            <Link href="/store" className="lado-cine-btn-gold">
              Shop Now →
            </Link>
          </div>
        </section>
      </div>
    </main>
  );
}
