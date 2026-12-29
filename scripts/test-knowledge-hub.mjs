import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  REPO_HANDBOOK_ENTRIES,
  STARTER_KNOWLEDGE_DOCS,
  STARTER_KNOWLEDGE_WORKFLOWS,
  slugifyKnowledgeKey,
  validateWorkflowNodes,
} from "../src/lib/knowledge-hub-seed.ts";

// 1. All 46 GitHub repos across all 4 groups are documented with unique names & HTTPS URLs
assert.equal(REPO_HANDBOOK_ENTRIES.length, 46, `Expected 46 repos, got ${REPO_HANDBOOK_ENTRIES.length}`);
assert.equal(new Set(REPO_HANDBOOK_ENTRIES.map((r) => r.name)).size, 46, "Repo names must be unique");
for (const entry of REPO_HANDBOOK_ENTRIES) {
  assert.match(entry.url, /^https:\/\/github\.com\//, `Invalid GitHub URL for ${entry.name}`);
  assert.ok(entry.simpleWhat.length >= 15, `Missing plain-English explanation for ${entry.name}`);
  assert.ok(entry.howLadoUses.length >= 15, `Missing Lado usage note for ${entry.name}`);
  assert.ok(entry.howToUse.length >= 10, `Missing how-to note for ${entry.name}`);
}

// 2. Starter Notion-style docs & n8n-style workflows are valid & non-empty
assert.ok(STARTER_KNOWLEDGE_DOCS.length >= 6);
assert.equal(new Set(STARTER_KNOWLEDGE_DOCS.map((d) => d.slug)).size, STARTER_KNOWLEDGE_DOCS.length);
assert.ok(STARTER_KNOWLEDGE_WORKFLOWS.length >= 6);
assert.equal(new Set(STARTER_KNOWLEDGE_WORKFLOWS.map((w) => w.slug)).size, STARTER_KNOWLEDGE_WORKFLOWS.length);
for (const wf of STARTER_KNOWLEDGE_WORKFLOWS) {
  const validated = validateWorkflowNodes(wf.nodes);
  assert.ok(validated.length >= 4, `Workflow ${wf.slug} should have >= 4 steps`);
}

// 3. Slugify + workflow validator sanitize bad input safely
assert.equal(slugifyKnowledgeKey("Hello World! (2026)"), "hello-world-2026");
const badNodes = validateWorkflowNodes([{ id: "../../bad", type: "unknown", title: "Step", detail: "Ok" }]);
assert.equal(badNodes[0].type, "action");
assert.ok(!badNodes[0].id.includes("/"));

// 4. Migration 054 RLS & API route auth/rate-limit checks
const sql = readFileSync("db/migrations/054_knowledge_hub_docs_and_workflows.sql", "utf8");
assert.match(sql, /ALTER TABLE public\.lado_knowledge_docs ENABLE ROW LEVEL SECURITY/);
assert.match(sql, /ALTER TABLE public\.lado_knowledge_workflows ENABLE ROW LEVEL SECURITY/);
assert.match(sql, /REVOKE ALL ON TABLE public\.lado_knowledge_docs FROM PUBLIC, anon, authenticated/);
assert.match(sql, /REVOKE ALL ON TABLE public\.lado_knowledge_workflows FROM PUBLIC, anon, authenticated/);

const api = readFileSync("src/app/api/admin/knowledge-hub/route.ts", "utf8");
assert.match(api, /getAdminActor\(req, "content"\)/);
assert.match(api, /enforceRateLimit/);
assert.match(api, /ON CONFLICT \(slug\) DO NOTHING/);

// 5. Sidebar promotes Knowledge into primary Workspace group
const shell = readFileSync("src/components/AdminShell.tsx", "utf8");
assert.match(shell, /href: "\/admin\/ai-knowledge", label: "Knowledge".*group: "Workspace"/);

console.log(`Knowledge Hub checks passed (repos=${REPO_HANDBOOK_ENTRIES.length}, docs=${STARTER_KNOWLEDGE_DOCS.length}, workflows=${STARTER_KNOWLEDGE_WORKFLOWS.length}).`);
