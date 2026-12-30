import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  KNOWLEDGE_FOLDERS,
  REPO_HANDBOOK_ENTRIES,
  STARTER_KNOWLEDGE_DOCS,
  STARTER_KNOWLEDGE_WORKFLOWS,
  sanitizeSafeInternalRoute,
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

// 2. Expanded 15 plain-English Notion-style docs across valid folders
assert.ok(STARTER_KNOWLEDGE_DOCS.length >= 15, `Expected >= 15 docs, got ${STARTER_KNOWLEDGE_DOCS.length}`);
assert.equal(new Set(STARTER_KNOWLEDGE_DOCS.map((d) => d.slug)).size, STARTER_KNOWLEDGE_DOCS.length);
const folderSet = new Set(KNOWLEDGE_FOLDERS);
for (const doc of STARTER_KNOWLEDGE_DOCS) {
  assert.ok(folderSet.has(doc.folder), `Doc ${doc.slug} uses unknown folder ${doc.folder}`);
  assert.ok(doc.contentMd.length >= 200, `Doc ${doc.slug} content too short`);
  assert.ok(doc.checklist.length >= 2, `Doc ${doc.slug} needs >= 2 checklist items`);
}

// 3. Expanded 16 deep n8n-style workflows (8 website + 8 admin), every node mapped end-to-end
assert.ok(STARTER_KNOWLEDGE_WORKFLOWS.length >= 16, `Expected >= 16 workflows, got ${STARTER_KNOWLEDGE_WORKFLOWS.length}`);
assert.equal(new Set(STARTER_KNOWLEDGE_WORKFLOWS.map((w) => w.slug)).size, STARTER_KNOWLEDGE_WORKFLOWS.length);
const webCount = STARTER_KNOWLEDGE_WORKFLOWS.filter((w) => w.scope === "website").length;
const adminCount = STARTER_KNOWLEDGE_WORKFLOWS.filter((w) => w.scope === "admin").length;
assert.equal(webCount, 8, `Expected 8 website workflows, got ${webCount}`);
assert.equal(adminCount, 8, `Expected 8 admin workflows, got ${adminCount}`);

for (const wf of STARTER_KNOWLEDGE_WORKFLOWS) {
  const validated = validateWorkflowNodes(wf.nodes);
  assert.ok(validated.length >= 4, `Workflow ${wf.slug} should have >= 4 steps`);
  for (const node of validated) {
    assert.ok((node.dataSource || "").length >= 10, `Node ${wf.slug}/${node.id} missing dataSource`);
    assert.ok((node.process || "").length >= 20, `Node ${wf.slug}/${node.id} missing process`);
    assert.ok((node.output || "").length >= 10, `Node ${wf.slug}/${node.id} missing output`);
    if (node.ownerScreen) {
      assert.ok(
        node.ownerScreen.startsWith("/") && !node.ownerScreen.startsWith("//") && !node.ownerScreen.includes("\\"),
        `Node ${wf.slug}/${node.id} has unsafe ownerScreen: ${node.ownerScreen}`
      );
    }
  }
}

// 4. Slugify + workflow validator sanitize bad types, duplicate IDs, control chars & unsafe ownerScreen URLs
assert.equal(slugifyKnowledgeKey("Hello World! (2026)"), "hello-world-2026");
assert.equal(sanitizeSafeInternalRoute("/\t/evil.com"), "");
assert.equal(sanitizeSafeInternalRoute("/\n/evil.com"), "");
assert.equal(sanitizeSafeInternalRoute("/api/auth/logout"), "");
assert.equal(sanitizeSafeInternalRoute("/auth/callback"), "");
assert.equal(sanitizeSafeInternalRoute("/admin/orders?tab=pending"), "/admin/orders?tab=pending");

const badNodes = validateWorkflowNodes([
  { id: "../../bad", type: "unknown", title: "Step", detail: "Ok", dataSource: "db", process: "check", output: "row", ownerScreen: "javascript:alert(1)" },
  { id: "n2", type: "data", title: "Ext", detail: "Ok", ownerScreen: "https://evil.com" },
  { id: "n3", type: "output", title: "Proto", detail: "Ok", ownerScreen: "//evil.com" },
  { id: "n4", type: "check", title: "Slash", detail: "Ok", ownerScreen: "\\\\evil" },
  { id: "n5", type: "action", title: "Good", detail: "Ok", ownerScreen: "/admin/orders" },
  { id: "n5", type: "action", title: "Dup", detail: "Ok", ownerScreen: "/api/admin/orders" },
]);
assert.equal(badNodes[0].type, "action");
assert.ok(!badNodes[0].id.includes("/"));
assert.equal(badNodes[0].ownerScreen, undefined);
assert.equal(badNodes[1].ownerScreen, undefined);
assert.equal(badNodes[2].ownerScreen, undefined);
assert.equal(badNodes[3].ownerScreen, undefined);
assert.equal(badNodes[4].ownerScreen, "/admin/orders");
assert.equal(badNodes[5].ownerScreen, undefined);
assert.notEqual(badNodes[4].id, badNodes[5].id, "Duplicate node IDs must be deduplicated");

// 5. Migration 054 RLS & API route auth/rate-limit/read-only GET/atomic upgrade checks
const sql = readFileSync("db/migrations/054_knowledge_hub_docs_and_workflows.sql", "utf8");
assert.match(sql, /ALTER TABLE public\.lado_knowledge_docs ENABLE ROW LEVEL SECURITY/);
assert.match(sql, /ALTER TABLE public\.lado_knowledge_workflows ENABLE ROW LEVEL SECURITY/);
assert.match(sql, /REVOKE ALL ON TABLE public\.lado_knowledge_docs FROM PUBLIC, anon, authenticated/);
assert.match(sql, /REVOKE ALL ON TABLE public\.lado_knowledge_workflows FROM PUBLIC, anon, authenticated/);

const api = readFileSync("src/app/api/admin/knowledge-hub/route.ts", "utf8");
assert.match(api, /getAdminActor\(req, "content"\)/);
assert.match(api, /enforceRateLimit/);
assert.match(api, /ON CONFLICT \(slug\) DO NOTHING/);
assert.match(api, /upgrade_starter_blueprints/);
assert.match(api, /updated_at <= t\.created_at \+ INTERVAL '5 seconds'/);
assert.match(api, /AND \(\$9::boolean OR sync_to_ai = FALSE\)/);
const getSection = api.slice(api.indexOf("export async function GET"), api.indexOf("export async function POST"));
assert.ok(!getSection.includes("upgradeStarterBlueprints"), "GET must stay strictly read-only");

// 6. Sidebar promotes Knowledge into primary Workspace group
const shell = readFileSync("src/components/AdminShell.tsx", "utf8");
assert.match(shell, /href: "\/admin\/ai-knowledge", label: "Knowledge".*group: "Workspace"/);

console.log(
  `Knowledge Hub checks passed (repos=${REPO_HANDBOOK_ENTRIES.length}, docs=${STARTER_KNOWLEDGE_DOCS.length}, workflows=${STARTER_KNOWLEDGE_WORKFLOWS.length}, web=${webCount}, admin=${adminCount}).`
);
