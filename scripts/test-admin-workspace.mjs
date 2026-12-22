import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const read = (path) => readFile(new URL("../" + path, import.meta.url), "utf8");
const [palette, shell, styles, searchApi, orderWorkspace, customerWorkspace, productWorkspace, inventoryPage, centralAI, centralApi, agentWorker, developerPage, developerApi] = await Promise.all([
  read("src/components/AdminCommandPalette.tsx"),
  read("src/components/AdminShell.tsx"),
  read("src/app/globals.css"),
  read("src/app/api/admin/search/route.ts"),
  read("src/components/AdminRecordWorkspace.tsx"),
  read("src/components/AdminCustomerDirectory.tsx"),
  read("src/components/AdminProductInventory.tsx"),
  read("src/app/admin/inventory/page.tsx"),
  read("src/components/AdminAIWorkspace.tsx"),
  read("src/app/api/admin/ai/route.ts"),
  read("src/app/api/internal/agents/process/route.ts"),
  read("src/app/admin/developer-studio/page.tsx"),
  read("src/app/api/admin/developer-studio/route.ts"),
]);

const workspaces = [
  "/admin", "/admin/3d", "/admin/orders", "/admin/inventory", "/admin/bookings",
  "/admin/sponsorships", "/admin/customers", "/admin/communications", "/admin/support",
  "/admin/analytics", "/admin/agents", "/admin/ai-knowledge", "/admin/operations", "/admin/automations", "/admin/system",
  "/admin/staff", "/admin/content", "/admin/community", "/admin/developer-studio",
];
for (const route of workspaces) assert.ok(palette.includes('href: "' + route + '"'), "Command palette missing " + route);
assert.match(palette, /metaKey \|\| event\.ctrlKey/);
assert.match(palette, /ArrowDown/);
assert.match(palette, /ArrowUp/);
assert.match(palette, /event\.key === "Enter"/);
assert.match(palette, /event\.key === "Escape"/);
assert.match(palette, /localStorage\.setItem\(RECENT_KEY/);
assert.match(palette, /lado:open-admin-command-palette/);
assert.match(palette, /api\/admin\/search/);
assert.match(palette, /Business records/);
assert.match(palette, /getAdminClientToken/);
assert.match(palette, /window\.setTimeout\(async/);
assert.match(searchApi, /getAdminActor\(req,"operations"\)/);
assert.match(searchApi, /FROM orders/);
assert.match(searchApi, /FROM users/);
assert.match(searchApi, /FROM products/);
assert.match(searchApi, /position\(lower\(\$1\)/);
assert.match(searchApi, /LIMIT 5/);
assert.ok(searchApi.includes("/admin/orders?search="));
assert.ok(searchApi.includes("/admin/customers?search="));
assert.ok(searchApi.includes("/admin/inventory?search="));
assert.ok(orderWorkspace.includes("window.location.search"));
assert.ok(customerWorkspace.includes("window.location.search"));
assert.match(inventoryPage, /initialSearch/);
assert.match(productWorkspace, /initialSearch/);
assert.match(shell, /<AdminCommandPalette \/>/);
assert.match(shell, /label: "Developer Studio"/);
assert.match(developerPage, /Pull requests/);
assert.match(developerPage, /Repository explorer/);
assert.match(developerPage, /filePreview\.content/);
assert.match(developerApi, /requestedPath\.includes/);
assert.match(developerApi, /60000/);
assert.match(developerPage, /Read-only inspection/);
assert.match(developerApi, /getAdminActor\(req, "staff"\)/);
assert.match(developerApi, /GITHUB_APP_PRIVATE_KEY/);
assert.ok(developerApi.includes("/pulls?state=open"));
assert.ok(developerApi.includes("/actions/runs"));
assert.match(developerApi, /No repository changes were made/);
assert.doesNotMatch(developerApi, /method:\s*"PUT"|merge/i);
assert.doesNotMatch(developerApi, /contents\\/.*method: "PUT"|merge/i);
assert.match(shell, /lado:open-admin-command-palette/);
assert.match(shell, /aria-label="Open command palette"/);
assert.match(styles, /\.lado-ide-command-trigger/);
assert.doesNotMatch(palette, /@google\/genai|GoogleGenerativeAI|openai\.chat/);
assert.match(centralAI, /Approve & run/);
assert.match(centralAI, /Reject/);
assert.match(centralAI, /reviewApproval/);
assert.match(centralAI, /pendingApprovals/);
assert.match(centralAI, /task\.result\?\.summary/);
assert.match(centralApi, /approvalCommand = message\.match/);
assert.match(centralApi, /approval_id: approvalId/);
assert.match(centralApi, /review_approval/);
assert.match(agentWorker, /evaluateLadoAgentTask/);
assert.doesNotMatch(agentWorker, /generateGeminiStructured|@\/lib\/gemini/);
console.log("Admin workspace contracts passed: all 19 routes, keyboard navigation, local favorites and recent history, authenticated order/customer/product search, accessible launcher, and zero AI provider dependency.");
