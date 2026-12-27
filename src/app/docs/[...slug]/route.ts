import { NextResponse } from "next/server";
import { readFile } from "node:fs/promises";
import path from "node:path";

// Only these explicitly approved documents may be served publicly.
const ALLOWED_DOCS = new Set([
  "CENTRAL_AI_ULTIMATE_ROADMAP.md",
  "SECURITY_INCIDENT_PLAYBOOK.md",
]);

type DocumentReader = (filePath: string, encoding: "utf8") => Promise<string>;

/**
 * Build a response for one explicitly allowlisted document.
 * Exported separately so path and filesystem failure behavior can be tested.
 */
export async function createPublicDocumentResponse(
  slug: string[] | undefined,
  readDocument: DocumentReader = readFile
): Promise<Response> {
  // Catch-all routes can receive multiple segments. Never collapse them into
  // a basename: only a single exact filename is valid.
  const filename = slug?.length === 1 ? slug[0] : "";

  if (!ALLOWED_DOCS.has(filename)) {
    return NextResponse.json(
      { error: "Document not found or not permitted" },
      { status: 404 }
    );
  }

  const filePath = path.join(process.cwd(), "docs", filename);

  try {
    const content = await readDocument(filePath, "utf8");
    return new NextResponse(content, {
      headers: {
        "Content-Type": "text/markdown; charset=utf-8",
        "Cache-Control": "public, max-age=3600",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    const code =
      typeof error === "object" && error !== null && "code" in error
        ? error.code
        : undefined;

    if (code === "ENOENT") {
      return NextResponse.json(
        { error: "Document not found" },
        { status: 404 }
      );
    }

    console.error("Unable to read allowlisted public document", {
      filename,
      error,
    });
    return NextResponse.json(
      { error: "Unable to read document" },
      { status: 500 }
    );
  }
}

export async function GET(
  _request: Request,
  context: { params: Promise<{ slug: string[] }> }
) {
  const { slug } = await context.params;
  return createPublicDocumentResponse(slug);
}

export const dynamic = "force-dynamic";
export const revalidate = 0;
