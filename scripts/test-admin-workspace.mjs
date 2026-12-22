import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const read = (path) => readFile(new URL("../" + path, import.meta.url), "utf8");
const [palette, shell, styles] = await Promise.all([
  read("src/components/AdminCommandPalette.tsx"),
  read("src/components/AdminShell.tsx"),
  read("src/app/globals.css"),
]);

const workspaces = [
  "/admin", "/admin/3d", "/admin/orders", "/admin/inventory", "/admin/bookings",
  "/admin/sponsorships", "/admin/customers", "/admin/communications", "/admin/support",
  "/admin/analytics", "/admin/agents", "/admin/ai-knowledge", "/admin/operations",
  "/admin/staff", "/admin/content", "/admin/community",
];
for (const route of workspaces) assert.ok(palette.includes('href: "' + route + '"'), "Command palette missing " + route);
assert.match(palette, /metaKey \|\| event\.ctrlKey/);
assert.match(palette, /ArrowDown/);
assert.match(palette, /ArrowUp/);
assert.match(palette, /event\.key === "Enter"/);
assert.match(palette, /event\.key === "Escape"/);
assert.match(palette, /localStorage\.setItem\(RECENT_KEY/);
assert.match(palette, /lado:open-admin-command-palette/);
assert.match(shell, /<AdminCommandPalette \/>/);
assert.match(shell, /lado:open-admin-command-palette/);
assert.match(shell, /aria-label="Open command palette"/);
assert.match(styles, /\.lado-ide-command-trigger/);
assert.doesNotMatch(palette, /@google\/genai|GoogleGenerativeAI|openai\.chat/);
console.log("Admin workspace contracts passed: all 16 routes, keyboard navigation, local recent history, accessible launcher, and zero AI provider dependency.");
