/**
 * Pure shared types, folder taxonomy, and sanitizers for the Lado Organics
 * Admin Knowledge Hub (Notion-style Docs, n8n-style Workflows, 46-Repo Guide).
 * Zero DB/Next imports so Node unit tests import it directly.
 */

export type KnowledgeDocSeed = {
  slug: string;
  folder: string;
  title: string;
  summary: string;
  contentMd: string;
  checklist: string[];
  tags: string[];
  isPinned: boolean;
  syncToAi: boolean;
  sortOrder: number;
};

export type WorkflowNodeType =
  | "trigger"
  | "data"
  | "check"
  | "action"
  | "approval"
  | "output"
  | "notify";

export type WorkflowNode = {
  id: string;
  type: WorkflowNodeType;
  title: string;
  detail: string;
  dataSource?: string;
  process?: string;
  output?: string;
  ownerScreen?: string;
};

export type WorkflowScope = "website" | "admin" | "both";

export type KnowledgeWorkflowSeed = {
  slug: string;
  name: string;
  category: string;
  scope?: WorkflowScope;
  summary: string;
  enabled: boolean;
  nodes: WorkflowNode[];
};

export type RepoStatus = "used_live" | "installed_skill" | "reference" | "optional_future";

export type RepoGuideEntry = {
  name: string;
  url: string;
  group: "Agent Workflows & Memory" | "Web, UI, Design & Video" | "SEO, AI Search & Audits" | "Selling, CRM & Support";
  status: RepoStatus;
  simpleWhat: string;
  howLadoUses: string;
  howToUse: string;
};

export const KNOWLEDGE_FOLDERS = [
  "Startup & Business",
  "Website Flows",
  "Admin & Operations",
  "Daily SOPs",
  "Product & Pricing",
  "Growth & Marketing",
  "Security & Tech",
  "Tools & Repos",
  "Notes & Ideas",
] as const;

export function slugifyKnowledgeKey(title: string): string {
  const clean = String(title || "")
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, "")
    .trim()
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .slice(0, 72)
    .replace(/^-|-$/g, "");
  return clean || `doc-${Date.now()}`;
}

export function sanitizeSafeInternalRoute(raw: unknown): string {
  if (typeof raw !== "string") return "";
  const clean = raw
    .replace(/[\u0000-\u001F\u007F\u200B-\u200F\uFEFF]/g, "")
    .trim()
    .slice(0, 120);
  if (!clean || !clean.startsWith("/") || clean.startsWith("//") || clean.includes("\\")) return "";
  if (/^\/(api|auth)(\/|$|\?|#)/i.test(clean)) return "";
  try {
    const parsed = new URL(clean, "https://ladoorganics.in");
    if (parsed.origin !== "https://ladoorganics.in") return "";
    if (!parsed.pathname.startsWith("/") || parsed.pathname.startsWith("//")) return "";
    return `${parsed.pathname}${parsed.search}${parsed.hash}`;
  } catch {
    return "";
  }
}

export function validateWorkflowNodes(raw: unknown): WorkflowNode[] {
  if (!Array.isArray(raw)) return [];
  const allowed = new Set<WorkflowNodeType>(["trigger", "data", "check", "action", "approval", "output", "notify"]);
  const seenIds = new Set<string>();
  return raw
    .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === "object"))
    .slice(0, 20)
    .map((item, idx) => {
      const rawType = String(item.type || "action");
      const baseId = String(item.id || `step-${idx + 1}`).replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 34) || `step-${idx + 1}`;
      let id = baseId;
      let suffix = 2;
      while (seenIds.has(id)) {
        id = `${baseId}-${suffix++}`.slice(0, 40);
      }
      seenIds.add(id);
      const dataSource = typeof item.dataSource === "string" ? item.dataSource.trim().slice(0, 400) : "";
      const process = typeof item.process === "string" ? item.process.trim().slice(0, 600) : "";
      const output = typeof item.output === "string" ? item.output.trim().slice(0, 400) : "";
      const ownerScreen = sanitizeSafeInternalRoute(item.ownerScreen);
      return {
        id,
        type: allowed.has(rawType as WorkflowNodeType) ? (rawType as WorkflowNodeType) : "action",
        title: String(item.title || "").trim().slice(0, 100) || `Step ${idx + 1}`,
        detail: String(item.detail || "").trim().slice(0, 320),
        ...(dataSource ? { dataSource } : {}),
        ...(process ? { process } : {}),
        ...(output ? { output } : {}),
        ...(ownerScreen ? { ownerScreen } : {}),
      };
    });
}
