import { NextResponse } from "next/server";
import fs from "fs";
import path from "path";
import { notFound } from "next/navigation";

// Allowlisted docs that may be served publicly.
// No other files under docs/ are exposed through this route.
const ALLOWED_DOCS = [
  "CENTRAL_AI_ULTIMATE_ROADMAP.md",
  "SECURITY_INCIDENT_PLAYBOOK.md",
];

export async function GET(
  _request: Request,
  context: { params: Promise<{ slug: string[] }> }
) {
  const { slug } = await context.params;
  const rawFilename = (slug || []).join("/");

  // Path-traversal guard: only ever reference a single file under docs/.
  const filename = path.basename(rawFilename);

  if (!ALLOWED_DOCS.includes(filename)) {
    return NextResponse.json(
      { error: "Document not found or not permitted" },
      { status: 404 }
    );
  }

  const filePath = path.join(process.cwd(), "docs", filename);

  try {
    const content = fs.readFileSync(filePath, "utf-8");
    return new NextResponse(content, {
      headers: {
        "Content-Type": "text/markdown",
        "Cache-Control": "public, max-age=3600",
      },
    });
  } catch {
    return notFound();
  }
}

export const dynamic = "force-dynamic";
export const revalidate = 0;