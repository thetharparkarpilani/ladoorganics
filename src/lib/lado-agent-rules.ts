import { makeResult, type AgentTaskInput, type AgentTaskResult } from "./agents/shared.ts";
import { runCommerceAgent } from "./agents/commerce-agents.ts";
import { runGrowthAgent } from "./agents/growth-agents.ts";
import { runCareOpsAgent } from "./agents/care-ops-agents.ts";
import { runPlatformAgent } from "./agents/platform-agents.ts";

export type { AgentTaskInput, AgentTaskResult };

/**
 * Deterministic, read-only workflows for all 24 Lado Organics agents.
 * Strictly zero database, network, or external AI API dependencies.
 */
export function evaluateLadoAgentTask(input: AgentTaskInput, now = Date.now()): AgentTaskResult {
  switch (input.agentKey) {
    case "central-manager":
    case "customer-support":
    case "customer-follow-up":
    case "quality-compliance":
    case "website-operations":
      return runCareOpsAgent(input, now)!;

    case "order-manager":
    case "inventory-manager":
    case "shipping-manager":
    case "returns-manager":
    case "supplier-manager":
    case "finance-analyst":
      return runCommerceAgent(input, now)!;

    case "marketing-manager":
    case "social-media-manager":
    case "seo-manager":
    case "sales-manager":
    case "product-manager":
      return runGrowthAgent(input)!;

    case "herd-erp-manager":
    case "blog-editorial-manager":
    case "community-moderator":
    case "stays-hospitality-manager":
    case "gau-seva-steward":
    case "loyalty-growth-manager":
    case "knowledge-librarian":
    case "security-audit-monitor":
      return runPlatformAgent(input, now)!;

    default:
      return makeResult(
        `No deterministic workflow registered for ${input.agentKey}.`,
        "No matching specialist rule.",
        "No work performed.",
        ["Register a tested workflow or request separately approved AI assistance."],
        ["Agent domain rule missing."]
      );
  }
}

/** AI is reserved for original language generation or ambiguous free-text interpretation. */
export function taskRequiresAi(title: string, instruction: string): boolean {
  const normalized = (title + " " + instruction).toLowerCase();
  const actionable = normalized.replace(
    /\b(?:do not|don't|never|avoid|without)\s+(?:write|rewrite|compose|brainstorm|translate|create|generate|draft|prepare|produce|make|plan|design|build|develop)\b/g,
    ""
  );
  const patterns = [
    /\b(?:write|rewrite|compose|brainstorm|translate)\b(?=.{0,140}\b(?:copy|caption|post|social|campaign|email|message|reply|response|article|blog|script|description|creative|content|report|plan|calendar|text|story|slogan|tagline|headline|faq|newsletter|reel|voiceover|press release|brand voice|product narrative|packaging copy)\b)/,
    /\b(?:create|generate|draft|prepare|produce|make|plan|design|build|develop)\b(?=.{0,120}\b(?:copy|caption|post|social|campaign|email|message|reply|response|article|blog|script|description|creative|calendar|story|slogan|tagline|headline|faq|newsletter|reel|voiceover|press release|brand voice|brand identity|product narrative|packaging copy|strategy|logo concept)\b)/,
    /\b(?:social media post|instagram caption|facebook post|ad copy|marketing copy|customer-facing reply|campaign strategy|content calendar|brand identity|product story|press release|logo concept)\b/,
    /\b(?:summari[sz]e|interpret)\b(?=.{0,80}\b(?:this|message|free.?text|complaint|question|customer request)\b)/,
  ];
  return patterns.some((pattern) => pattern.test(actionable));
}
