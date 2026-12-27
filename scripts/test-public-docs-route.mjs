import test from "node:test";
import assert from "node:assert/strict";
import { createPublicDocumentResponse } from "../src/app/docs/[...slug]/route.ts";

test("serves only an exact allowlisted filename", async () => {
  const response = await createPublicDocumentResponse(
    ["CENTRAL_AI_ULTIMATE_ROADMAP.md"],
    async (filePath, encoding) => {
      assert.match(filePath, /docs[\\/]CENTRAL_AI_ULTIMATE_ROADMAP\\.md$/);
      assert.equal(encoding, "utf8");
      return "# Public roadmap";
    }
  );

  assert.equal(response.status, 200);
  assert.equal(response.headers.get("content-type"), "text/markdown; charset=utf-8");
  assert.equal(response.headers.get("x-content-type-options"), "nosniff");
  assert.equal(await response.text(), "# Public roadmap");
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
    const response = await createPublicDocumentResponse(slug, readDocument);
    assert.equal(response.status, 404);
  }

  assert.equal(readAttempted, false);
});

test("reports a missing allowlisted document as 404", async () => {
  const response = await createPublicDocumentResponse(
    ["SECURITY_INCIDENT_PLAYBOOK.md"],
    async () => {
      const error = new Error("missing");
      error.code = "ENOENT";
      throw error;
    }
  );

  assert.equal(response.status, 404);
  assert.deepEqual(await response.json(), { error: "Document not found" });
});

test("reports filesystem permission and I/O failures as 500", async () => {
  for (const code of ["EACCES", "EIO"]) {
    const response = await createPublicDocumentResponse(
      ["SECURITY_INCIDENT_PLAYBOOK.md"],
      async () => {
        const error = new Error("filesystem failure");
        error.code = code;
        throw error;
      }
    );

    assert.equal(response.status, 500);
    assert.deepEqual(await response.json(), { error: "Unable to read document" });
  }
});
