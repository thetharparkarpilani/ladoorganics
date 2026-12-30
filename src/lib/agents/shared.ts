/**
 * Shared pure helpers for Lado Organics' zero-API deterministic agents.
 * Strictly no database, network, environment, or AI-provider imports.
 */

export type AgentTaskInput = {
  agentKey: string;
  agentName: string;
  title: string;
  instruction: string;
  context: Record<string, unknown>;
};

export type AgentSubtaskProposal = {
  agent_key: string;
  title: string;
  instruction: string;
};

export type AgentTaskResult = {
  summary: string;
  analysis: string;
  draft: string;
  recommendations: string[];
  missing_information: string[];
  proposed_subtasks: AgentSubtaskProposal[];
};

export type Row = Record<string, unknown>;

export const rows = (data: Record<string, unknown>, key: string): Row[] =>
  Array.isArray(data[key])
    ? (data[key] as unknown[]).filter((x): x is Row => Boolean(x) && typeof x === "object")
    : [];

export const str = (row: Row, key: string): string => String(row[key] ?? "").trim();

export const num = (value: unknown): number => {
  const parsed = typeof value === "number" ? value : Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
};

export const timestamp = (value: unknown): number => {
  const parsed = Date.parse(String(value ?? ""));
  return Number.isFinite(parsed) ? parsed : 0;
};

export const ageDays = (value: unknown, now: number): number => {
  const ts = timestamp(value);
  return ts ? Math.max(0, Math.floor((now - ts) / 86400000)) : 0;
};

export const daysUntil = (value: unknown, now: number): number | null => {
  const ts = timestamp(value);
  return ts ? Math.ceil((ts - now) / 86400000) : null;
};

export const inr = (value: number): string =>
  "₹" + Math.round(value).toLocaleString("en-IN");

export const pct = (part: number, total: number): number =>
  total > 0 ? Math.round((part / total) * 100) : 0;

export const clampScore = (value: number): number =>
  Math.max(0, Math.min(100, Math.round(value)));

export const countBy = (items: Row[], key: string): Map<string, number> => {
  const map = new Map<string, number>();
  for (const item of items) {
    const label = str(item, key) || "unknown";
    map.set(label, (map.get(label) || 0) + 1);
  }
  return map;
};

export const formatCounts = (items: Row[], key: string): string[] =>
  [...countBy(items, key).entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([label, count]) => `- ${label}: ${count}`);

export const formatGroupedCounts = (
  items: Row[],
  labelKey: string,
  countKey: string
): string[] =>
  [...items]
    .sort((a, b) => str(a, labelKey).localeCompare(str(b, labelKey)))
    .map((item) => `- ${str(item, labelKey) || "unknown"}: ${num(item[countKey])}`);

export const makeResult = (
  summary: string,
  analysis: string,
  draft: string,
  recommendations: string[],
  missing_information: string[] = [],
  proposed_subtasks: AgentSubtaskProposal[] = []
): AgentTaskResult => ({
  summary,
  analysis,
  draft,
  recommendations,
  missing_information,
  proposed_subtasks,
});

export function tokenizeText(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]+/gu, " ")
    .split(/\s+/)
    .filter((token) => token.length >= 2);
}

/**
 * Deterministic token + bigram + domain synonym scorer for Hindi/Hinglish/English
 * support queries without calling any external embedding or LLM service.
 */
const SYNONYM_GROUPS: string[][] = [
  ["ghee", "ghrit", "घी", "bilona", "बिलोना", "a2"],
  ["dhoop", "dhup", "incense", "धूप", "agarbatti", "puja", "pooja"],
  ["vermicompost", "khad", "kechua", "compost", "soil", "खाद", "केंचुआ"],
  ["delivery", "shipping", "dispatch", "courier", "track", "tracking", "डिलीवरी"],
  ["return", "refund", "replace", "damaged", "leak", "broken", "वापसी", "रिफंड"],
  ["cod", "cash", "upi", "payment", "pay", "utr", "भुगतान"],
  ["batch", "trace", "lab", "test", "fssai", "pure", "purity", "बैच"],
  ["stay", "bhunga", "visit", "farm", "pilani", "booking", "भुंगा", "पिलानी"],
  ["coupon", "discount", "code", "offer", "bronze5", "silver10", "कूपन"],
];

export function expandWithSynonyms(tokens: string[]): Set<string> {
  const expanded = new Set(tokens);
  for (const group of SYNONYM_GROUPS) {
    if (group.some((term) => expanded.has(term))) {
      for (const term of group) expanded.add(term);
    }
  }
  return expanded;
}
