import test from "node:test";
import assert from "node:assert/strict";
import { loadPublicDocument } from "../src/lib/public-documents.ts";

test("loads only an exact allowlisted filename", async () => {
  const result = await loadPublicDocument(
    ["CENTRAL_AI_ULTIMATE_ROADMAP.md"],
    async (filePath, encoding) => {
      assert.ok(filePath.endsWith("CENTRAL_AI_ULTIMATE_ROADMAP.md"));
      assert.equal(encoding, "utf8");
      return "# Public roadmap";
    }
  );

  assert.deepEqual(result, { status: 200, content: "# Public roadmap" });
});

test("rejects nested paths and path traversal before reading any file", async () => {
  let readAttempted = false;
  const readDocument = async () => {
    readAttempted = true;
    return "should not be read";
  };

  for (const slug of [
    ["nested", "CENTRAL_AI_ULTIMATE_ROADMAP.md"],
    ["..", "CENTRAL_AI_ULTIMATE_ROADMAP.md"],
    ["SECURITY_INCIDENT_PLAYBOOK.md", "extra"],
    ["not-allowlisted.md"],
    [],
  ]) {
    const result = await loadPublicDocument(slug, readDocument);
    assert.equal(result.status, 404);
  }

  assert.equal(readAttempted, false);
});

test("reports a missing allowlisted document as 404", async () => {
  const result = await loadPublicDocument(
    ["SECURITY_INCIDENT_PLAYBOOK.md"],
    async () => {
      const error = new Error("missing");
      error.code = "ENOENT";
      throw error;
    }
  );

  assert.deepEqual(result, { status: 404, error: "Document not found" });
});

test("reports filesystem permission and I/O failures as 500", async () => {
  const originalError = console.error;
  console.error = () => {};

  try {
    for (const code of ["EACCES", "EIO"]) {
      const result = await loadPublicDocument(
        ["SECURITY_INCIDENT_PLAYBOOK.md"],
        async () => {
          const error = new Error("filesystem failure");
          error.code = code;
          throw error;
        }
      );

      assert.deepEqual(result, { status: 500, error: "Unable to read document" });
    }
  } finally {
    console.error = originalError;
  }
});
