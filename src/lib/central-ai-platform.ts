export type CentralRisk = "low" | "medium" | "high" | "critical";
export type CentralExecutionMode = "plan_only" | "deterministic" | "external_action" | "code_change" | "production_change";
export type CentralMissionStep = {
  order: number;
  title: string;
  description: string;
  agentKey: string;
  riskLevel: CentralRisk;
  requiresOwnerApproval: boolean;
  executionMode: CentralExecutionMode;
  dependsOn: number[];
};
export type CentralMissionPlan = {
  title: string;
  objective: string;
  riskLevel: CentralRisk;
  status: "planned" | "needs_information";
  missingInformation: string[];
  steps: CentralMissionStep[];
  safeguards: string[];
  executionMode: "deterministic_plan_only";
  simulation: { mode: "static_preview"; affectedAreas: string[]; potentialImpacts: string[]; rollbackConsiderations: string[]; externalSideEffects: false };
};

const rules: Array<{ pattern: RegExp; agent: string; title: string; description: string }> = [
  { pattern: /website|seo|search|page|accessibility|performance/i, agent: "seo-manager", title: "Inspect website and discover evidence", description: "Review the relevant pages, technical signals and measurable evidence. Record URLs and observed facts." },
  { pattern: /code|bug|fix|build|developer|github|deploy|software/i, agent: "website-operations", title: "Inspect implementation and dependencies", description: "Trace the relevant code path, identify dependencies and document a reproducible root cause before proposing a patch." },
  { pattern: /order|payment|checkout|fulfil|fulfill|shipping/i, agent: "order-manager", title: "Review order and fulfilment workflow", description: "Inspect permitted order aggregates and workflow state; do not change orders or move money." },
  { pattern: /stock|inventory|replenish|warehouse/i, agent: "inventory-manager", title: "Analyse inventory position", description: "Review stock records, identify low-stock risk and prepare a recommendation without changing quantities." },
  { pattern: /customer|support|complaint|email|whatsapp/i, agent: "customer-support", title: "Prepare customer-care analysis", description: "Use approved records and consent state; prepare a draft only and do not send a message." },
  { pattern: /\bcommunity\s+(?:page|post)\b|\bpost(?:ing)?\s+(?:to|on)\s+(?:the\s+)?(?:community|social|instagram|facebook|youtube|pinterest|threads|x)\b|\b(?:instagram|facebook|youtube|pinterest|threads)\s+(?:post|content)\b/i, agent: "social-media-manager", title: "Prepare public content draft", description: "Prepare a factual, platform-specific draft and asset checklist for owner review. Do not publish, upload or message." },
  { pattern: /marketing|campaign|social|instagram|content|publish/i, agent: "marketing-manager", title: "Prepare growth and content plan", description: "Review approved brand facts and performance evidence; prepare content drafts without publishing." },
  { pattern: /sales|lead|wholesale|b2b/i, agent: "sales-manager", title: "Review sales and lead pipeline", description: "Analyse permitted lead aggregates and prepare follow-up recommendations without contacting prospects." },
  { pattern: /product|catalogue|catalog|price|pricing/i, agent: "product-manager", title: "Audit product catalogue facts", description: "Compare product information against approved records; do not alter product details or prices." },
  { pattern: /finance|revenue|profit|expense|refund|accounts/i, agent: "finance-analyst", title: "Reconcile available financial evidence", description: "Separate recorded order totals from settled funds; identify missing reconciliation evidence." },
  { pattern: /fssai|compliance|quality|batch|certificate/i, agent: "quality-compliance", title: "Review compliance evidence", description: "Check supplied records and dates; flag missing evidence rather than assuming compliance." },
  { pattern: /supplier|procurement|purchase/i, agent: "supplier-manager", title: "Review supplier and procurement needs", description: "Review available supplier records and draft a purchase recommendation for owner review." },
];

const highRisk = /\b(?:send|email|whatsapp|publish|deploy|merge|refund|payment|price|delete|remove|production|grant access|secret|credential)\b|\bpost(?:ing)?\s+(?:to|on)\b/i;
const criticalRisk = /\b(?:refund|payment|delete|remove|secret|credential|api key)\b|\b(?:change|update|set)\b.{0,30}\b(?:price|pricing)\b|\bproduction\b.{0,24}\b(?:deploy(?:ment)?|code|database|migration)\b|\bdeploy(?:ment)?\b.{0,24}\bproduction\b|\bmerge\b.{0,24}\b(?:main|production)\b|\b(?:grant|change|elevate)\b.{0,24}\baccess\b/i;

const centralRiskRank: Record<CentralRisk, number> = { low: 0, medium: 1, high: 2, critical: 3 };

export function maxCentralRisk(left: CentralRisk, right: CentralRisk): CentralRisk {
  return centralRiskRank[left] >= centralRiskRank[right] ? left : right;
}

export function classifyCentralRisk(instruction: string): CentralRisk {
  if (criticalRisk.test(instruction)) return "critical";
  if (highRisk.test(instruction)) return "high";
  if (/audit|review|analyse|analyze|investigate|monitor|check|report/i.test(instruction)) return "medium";
  return "low";
}

export function planCentralAIMission(instruction: string): CentralMissionPlan {
  const objective = instruction.trim().replace(/\s+/g, " ");
  const risk = classifyCentralRisk(objective);
  const missingInformation: string[] = [];
  if (objective.length < 12) missingInformation.push("A more specific objective and expected outcome are needed.");
  if (/for (?:the )?(?:customer|supplier|order|product)\b/i.test(objective) && !/\b(?:id|number|sku|email|reference)\b/i.test(objective)) {
    missingInformation.push("Identify the exact customer, supplier, order or product before any record-specific work.");
  }
  if (/deploy|publish|send|refund|price|delete|\\bpost(?:ing)?\\s+(?:to|on)\\b/i.test(objective)) {
    missingInformation.push("The exact target, intended change and required owner approval must be confirmed before execution.");
  }

  const matched = rules.filter((rule) => rule.pattern.test(objective));
  const selected = matched.length ? matched : [{ agent: "central-manager", title: "Clarify objective and select specialist", description: "Break the objective into verifiable deliverables and identify the specialist capability required." }];
  const steps: CentralMissionStep[] = selected.map((rule, index) => ({
    order: index + 1,
    title: rule.title,
    description: rule.description,
    agentKey: rule.agent,
    riskLevel: risk,
    requiresOwnerApproval: risk === "high" || risk === "critical"
      || /\b(code|bug|fix|build|developer|software|github|deploy|merge)\b/i.test(objective),
    executionMode: risk === "critical" && /deploy|merge|production/i.test(objective) ? "production_change"
      : /code|bug|fix|build|developer|software|github/i.test(objective) ? "code_change"
      : /send|publish|refund|payment|price|delete/i.test(objective) ? "external_action"
      : "plan_only",
    dependsOn: index ? [index] : [],
  }));
  steps.push({
    order: steps.length + 1,
    title: "Verify outcome and assemble evidence",
    description: "Record source references, checks performed, unresolved risks and a factual completion summary. Do not mark complete without evidence.",
    agentKey: "central-manager",
    riskLevel: risk,
    requiresOwnerApproval: risk === "high" || risk === "critical",
    executionMode: "plan_only",
    dependsOn: steps.length ? [steps.length] : [],
  });

  const affectedAreas = [
    ...( /website|seo|page|code|bug|build|deploy/i.test(objective) ? ["Storefront pages, navigation, metadata and build pipeline"] : []),
    ...( /order|checkout|payment|refund|shipping/i.test(objective) ? ["Checkout, order state, payment records and fulfilment dependencies"] : []),
    ...( /product|catalogue|catalog|price|pricing/i.test(objective) ? ["Product catalogue, product detail pages and purchase conversion"] : []),
    ...( /stock|inventory|warehouse/i.test(objective) ? ["Variant availability, stock ledger and order allocation"] : []),
    ...( /customer|support|email|whatsapp|message/i.test(objective) ? ["Customer communication records, consent and support workflows"] : []),
    ...( /marketing|campaign|social|publish|seo|\\bpost(?:ing)?\\s+(?:to|on)\\b/i.test(objective) ? ["Campaign assets, search visibility and public brand surfaces"] : []),
    ...( /finance|revenue|expense|refund/i.test(objective) ? ["Financial reporting, reconciliation and refund audit trail"] : []),
    ...( /fssai|compliance|quality|batch/i.test(objective) ? ["Product claims, batch evidence and compliance records"] : []),
  ];
  const simulation = {
    mode: "static_preview" as const,
    affectedAreas: affectedAreas.length ? affectedAreas : ["The requested workflow and its assigned specialist agent"],
    potentialImpacts: [
      "This is a rule-based blast-radius estimate, not a live production simulation.",
      "No database records, customer messages, public content, product prices or production code are changed by this preview.",
      "Actual impact must be re-evaluated against the current repository and database state immediately before execution.",
    ],
    rollbackConsiderations: [
      "Capture a before-state snapshot and source references before any approved mutation.",
      "Prefer reversible changes and isolated branches; use provider-supported rollback for deployments.",
      "Payments, customer messages and public publication may not be fully reversible; require explicit approval and a recovery plan.",
    ],
    externalSideEffects: false as const,
  };
  return {
    title: objective.length > 120 ? objective.slice(0, 117) + "..." : objective,
    objective,
    riskLevel: risk,
    status: missingInformation.length ? "needs_information" : "planned",
    missingInformation,
    steps,
    safeguards: [
      "This plan does not execute external actions, modify production code, publish content, change prices or move money.",
      "Unknown facts remain explicit and must be resolved from an authoritative source.",
      "High-risk and critical actions require a fresh owner approval bound to the exact action and target.",
      "Completion requires inspectable evidence, not an agent-generated success statement.",
    ],
    executionMode: "deterministic_plan_only",
    simulation,
  };
}

export const CENTRAL_AI_POLICY_CATALOG = [
  { key: "read_only_business_data", label: "Read-only business data", decision: "allow", risk: "low" },
  { key: "draft_internal_content", label: "Internal drafts and reports", decision: "allow", risk: "medium" },
  { key: "customer_communication", label: "Send customer communications", decision: "require_approval", risk: "high" },
  { key: "public_publishing", label: "Publish public content", decision: "require_approval", risk: "high" },
  { key: "catalogue_price_change", label: "Change catalogue or prices", decision: "require_approval", risk: "critical" },
  { key: "payments_refunds", label: "Payments and refunds", decision: "require_approval", risk: "critical" },
  { key: "production_code_change", label: "Production code changes", decision: "require_approval", risk: "critical" },
  { key: "secrets_and_permissions", label: "Secrets and permission grants", decision: "deny", risk: "critical" },
] as const;
