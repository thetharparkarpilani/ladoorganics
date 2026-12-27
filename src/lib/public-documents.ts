import { readFile } from "node:fs/promises";
import path from "node:path";

const ALLOWED_PUBLIC_DOCUMENTS = new Set([
  "CENTRAL_AI_ULTIMATE_ROADMAP.md",
  "SECURITY_INCIDENT_PLAYBOOK.md",
]);

type DocumentReader = (filePath: string, encoding: "utf8") => Promise<string>;

export type PublicDocumentResult =
  | { status: 200; content: string }
  | { status: 404 | 500; error: string };

/**
 * Load one explicitly allowlisted public document.
 * The reader is injectable so path validation and filesystem failures can be
 * tested without importing the Next.js route runtime.
 */
export async function loadPublicDocument(
  slug: string[] | undefined,
  readDocument: DocumentReader = readFile
): Promise<PublicDocumentResult> {
  // Never collapse a multi-segment catch-all path to its basename.
  const filename = slug?.length === 1 ? slug[0] : "";

  if (!ALLOWED_PUBLIC_DOCUMENTS.has(filename)) {
    return { status: 404, error: "Document not found or not permitted" };
  }

  const filePath = path.join(process.cwd(), "docs", filename);

  try {
    return {
      status: 200,
      content: await readDocument(filePath, "utf8"),
    };
  } catch (error) {
    const code =
      typeof error === "object" && error !== null && "code" in error
        ? error.code
        : undefined;

    if (code === "ENOENT") {
      return { status: 404, error: "Document not found" };
    }

    console.error("Unable to read allowlisted public document", {
      filename,
      error,
    });
    return { status: 500, error: "Unable to read document" };
  }
}
