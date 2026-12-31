import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { LADO_SOCIAL_LINKS } from "@/lib/lado-social-links";
import { SITE_URL } from "@/lib/seo-metadata";

export const runtime = "nodejs";
export const revalidate = 300;

function mdText(value: unknown, max = 240): string {
  return String(value || "")
    .replace(/[\r\n]+/g, " ")
    .replace(/[[\]]/g, "\\$&")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, max);
}

export async function GET() {
  const lines: string[] = [
    "# Lado Organics",
    "",
    `> Lado Organics is a heritage farm-to-table brand rooted in Pilani, Jhunjhunu, Rajasthan, India (${SITE_URL}). We craft hand-churned A2 Bilona Ghee from indigenous Tharparkar cow curd, zero-charcoal Tharparkar Dhoop (non-food), biogas-slurry Pure Kechua Khad vermicompost (non-food), Deep Work Bhunga stays, and Gau Seva sponsorships.`,
    "",
    `- Canonical Site: ${SITE_URL}`,
    `- Sitemap: ${SITE_URL}/sitemap.xml`,
    "- Entity & Registration: Lado Organics · MSME UDYAM-RJ-21-0104324",
    "- Location: Near Ganesh Mandir, Pilani, Jhunjhunu, Rajasthan 333031, India",
    "- WhatsApp Support: https://wa.me/919636100337",
    "- Support Email: contact@ladoorganics.in",
    "",
    "## Core Storefront & Products",
    `- [All Farm Products](${SITE_URL}/store): Live Pilani farm collection with Razorpay, Manual UPI, and Cash on Delivery checkout.`,
  ];

  try {
    const products = await db.query(
      `SELECT p.slug, p.name_en, p.description_en,
              MIN(v.price_inr)::int AS min_price
         FROM public.products p
         LEFT JOIN public.product_variants v
           ON v.product_id = p.id AND v.stock_qty > 0 AND v.price_inr > 0
        WHERE p.is_active = TRUE AND p.slug IS NOT NULL
        GROUP BY p.id, p.slug, p.name_en, p.description_en
        ORDER BY p.slug ASC
        LIMIT 100`
    );
    if (products.rows.length > 0) {
      for (const p of products.rows) {
        const priceNote = Number(p.min_price) > 0 ? ` — from ₹${Number(p.min_price).toLocaleString("en-IN")}` : "";
        const slug = encodeURIComponent(String(p.slug || "").trim());
        lines.push(`- [${mdText(p.name_en, 120)}](${SITE_URL}/store/${slug}): ${mdText(p.description_en, 240)}${priceNote}`);
      }
    } else {
      throw new Error("empty_products");
    }
  } catch {
    lines.push(
      `- [A2 Bilona Ghee](${SITE_URL}/store/a2-bilona-ghee): Small-batch A2 Bilona Ghee from indigenous Tharparkar cow milk in Pilani, Rajasthan.`,
      `- [Tharparkar Dhoop](${SITE_URL}/store/tharparkar-dhoop): Zero-charcoal sacred care dhoop crafted from cow dung and natural botanical binders (non-food).`,
      `- [Pure Kechua Khad](${SITE_URL}/store/pure-kechua-khad): Biogas-slurry organic vermicompost for gardens and soil care (non-food).`,
      `- [Deep Work Bhunga Stay](${SITE_URL}/store/deep-work-bhunga-stay): Quiet earthen mud-house Bhunga stay in Pilani, Rajasthan.`
    );
  }

  lines.push(
    "",
    "## Experiences, Traceability & Farm Charter",
    `- [Explore 3D Farm](${SITE_URL}/experience-3d): Interactive 3D tour of the Pilani farm and Tharparkar heritage.`,
    `- [Farm Experiences & Bhunga Stays](${SITE_URL}/experiences): Mud-house eco-stay enquiries and Pilani farm visits.`,
    `- [Pilani Blog & Guides](${SITE_URL}/blog): Practical articles on Bilona ghee, Tharparkar heritage, dhoop, and vermicompost.`,
    `- [Batch QR Traceability](${SITE_URL}/trace): Public lookup for owner-approved production batches.`,
    `- [Our Story](${SITE_URL}/our-story): Tharparkar cattle heritage and circular farm practices in Pilani.`,
    `- [Knowledge Hub](${SITE_URL}/knowledge): Farm resource cycle, Bilona process notes, and FAQs.`,
    `- [Essentials Club](${SITE_URL}/essentials-club): Repeat delivery interest for households.`,
    `- [Corporate & Event Gifting](${SITE_URL}/corporate): Bulk hampers and GST-invoiced gifting enquiries.`,
    `- [Official Connect Card](${SITE_URL}/connect): Digital card, .vcf contact download, and QR code.`,
    "",
    "## Published Blog Articles"
  );

  try {
    const posts = await db.query(
      `SELECT slug, title, excerpt
         FROM public.blog_posts
        WHERE status = 'published' AND slug IS NOT NULL
        ORDER BY published_at DESC NULLS LAST
        LIMIT 50`
    );
    if (posts.rows.length > 0) {
      for (const post of posts.rows) {
        const summary = mdText(post.excerpt, 160);
        const slug = encodeURIComponent(String(post.slug || "").trim());
        lines.push(`- [${mdText(post.title, 160)}](${SITE_URL}/blog/${slug})${summary ? `: ${summary}` : ""}`);
      }
    } else {
      lines.push(`- Browse latest articles at ${SITE_URL}/blog`);
    }
  } catch {
    lines.push(`- Browse latest articles at ${SITE_URL}/blog`);
  }

  lines.push(
    "",
    "## Official Social Profiles",
    ...LADO_SOCIAL_LINKS.map((link) => `- [${link.name}](${link.href}): ${link.handle}`),
    "",
    "## Policies & Customer Support",
    `- [Customer Support & FAQs](${SITE_URL}/contact): WhatsApp support and Pilani farm details.`,
    `- [Policies](${SITE_URL}/policies): Overview of all store policies.`,
    `- [Privacy Policy](${SITE_URL}/policies/privacy): Personal data and payment security terms.`,
    `- [Shipping Policy](${SITE_URL}/policies/shipping): Dispatch timelines (2–4 business days) and India coverage.`,
    `- [Cancellations & No-Return Policy](${SITE_URL}/policies/refunds): Strict no-return policy and 24-hour transit damage replacement.`,
    `- [Terms & Conditions](${SITE_URL}/policies/terms): UDYAM registration, pricing, and Jhunjhunu jurisdiction.`
  );

  return new NextResponse(lines.join("\n") + "\n", {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public, s-maxage=300, stale-while-revalidate=3600",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
