import Link from "next/link";
import type { Metadata } from "next";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Journal & Guides | Lado Organics Pilani",
  description:
    "Farm journals, A2 Bilona ghee guides, Tharparkar heritage stories, and research-backed articles from Lado Organics in Pilani, Rajasthan.",
  alternates: { canonical: "/blog" },
  openGraph: {
    title: "Journal & Guides | Lado Organics Pilani",
    description:
      "Farm journals, A2 Bilona ghee guides, Tharparkar heritage stories, and research-backed articles from Lado Organics in Pilani, Rajasthan.",
    url: "https://ladoorganics.in/blog",
    type: "website",
    images: [{ url: "/connect-card.png?title=Lado+Organics", width: 1200, height: 630, alt: "Lado Organics Journal" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "Journal & Guides | Lado Organics Pilani",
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
  published_at: string | null;
  author_name: string;
};

async function loadPublishedPosts(): Promise<BlogSummary[]> {
  try {
    const r = await db.query(
      `SELECT id::text, slug, title, excerpt, published_at, author_name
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

  return (
    <main className="lado-knowledge-page min-h-screen px-4 py-14 sm:px-6 lg:px-10">
      <div className="mx-auto max-w-5xl space-y-10">
        <header className="lado-heritage-hero rounded-[2rem] border p-8 text-[#faf4e6] sm:p-12">
          <p className="text-[11px] font-extrabold uppercase tracking-[0.22em] text-[#f4d47c]">
            Lado Organics · Pilani Journal
          </p>
          <h1 className="mt-3 font-serif text-3xl font-semibold leading-tight sm:text-5xl">
            Stories, craft guides &amp; living-farm notes
          </h1>
          <p className="mt-4 max-w-2xl text-sm leading-relaxed text-[#faf4e6]/85">
            Practical reading on traditional wooden Bilona A2 ghee, zero-charcoal sacred care,
            regenerative vermicompost soil, and Tharparkar heritage in Pilani, Rajasthan.
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link href="/store" className="lado-cine-btn-gold">
              Shop Collection ↗
            </Link>
            <Link href="/knowledge" className="lado-cine-btn-glass">
              Knowledge Hub ↗
            </Link>
          </div>
        </header>

        {posts.length === 0 ? (
          <section className="rounded-3xl border border-[#d8b45c]/35 bg-[#fffdf7] p-10 text-center text-[#102a1b] shadow-sm">
            <h2 className="font-serif text-2xl font-medium">Fresh articles coming soon</h2>
            <p className="mx-auto mt-3 max-w-lg text-sm leading-relaxed text-[#4f5c50]">
              Our Pilani farm journal is being curated. In the meantime, explore our Bilona craft
              manuals in the Knowledge Hub or verify any batch live.
            </p>
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              <Link href="/knowledge" className="lado-cine-btn-forest">
                Open Knowledge Hub ↗
              </Link>
              <Link href="/trace" className="lado-cine-btn-forest-outline">
                Trace a Batch ↗
              </Link>
            </div>
          </section>
        ) : (
          <section className="grid gap-6 md:grid-cols-2">
            {posts.map((post) => (
              <article
                key={post.id}
                className="flex flex-col justify-between rounded-3xl border border-[#d8b45c]/35 bg-[#fffdf7] p-7 text-[#102a1b] shadow-sm transition hover:shadow-md"
              >
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#8a5e19]">
                    {post.published_at
                      ? new Date(post.published_at).toLocaleDateString("en-IN", {
                          day: "numeric",
                          month: "short",
                          year: "numeric",
                        })
                      : "Published"}
                    {" · "}
                    {post.author_name || "Lado Organics Farm"}
                  </p>
                  <h2 className="mt-2 font-serif text-2xl font-medium leading-snug">
                    <Link href={`/blog/${post.slug}`} className="hover:underline">
                      {post.title}
                    </Link>
                  </h2>
                  {post.excerpt && (
                    <p className="mt-3 text-sm leading-relaxed text-[#4f5c50]">{post.excerpt}</p>
                  )}
                </div>
                <div className="mt-6">
                  <Link href={`/blog/${post.slug}`} className="lado-cine-btn-forest">
                    Read Article ↗
                  </Link>
                </div>
              </article>
            ))}
          </section>
        )}
      </div>
    </main>
  );
}
