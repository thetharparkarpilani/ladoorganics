import { NextResponse } from "next/server";
import { loadPublicDocument } from "@/lib/public-documents";

export async function GET(
  _request: Request,
  context: { params: Promise<{ slug: string[] }> }
) {
  const { slug } = await context.params;
  const result = await loadPublicDocument(slug);

  if (result.status !== 200) {
    return NextResponse.json(
      { error: result.error },
      { status: result.status }
    );
  }

  return new NextResponse(result.content, {
    headers: {
      "Content-Type": "text/markdown; charset=utf-8",
      "Cache-Control": "public, max-age=3600",
      "X-Content-Type-Options": "nosniff",
      "X-Robots-Tag": "noindex, nofollow, noarchive",
    },
  });
}

export const dynamic = "force-dynamic";
export const revalidate = 0;
