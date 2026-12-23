export type LadoReferenceSkillGuide = {
  id: string;
  name: string;
  description: string;
  sourcePath: string;
  sourceUrl: string;
  targetAgents: readonly string[];
  version: number;
  executionMode: "instruction_reference";
  referenceOnly: true;
  modelRequiredForListing: false;
};

const guides: LadoReferenceSkillGuide[] = [
  {
    "id": "agent-memory-codebase-intelligence",
    "name": "Agent Memory Codebase Intelligence",
    "description": "Build reliable codebase understanding, session handoffs and decision memory for recurring Lado Organics engineering work.",
    "sourcePath": ".agents/skills/agent-memory-codebase-intelligence/SKILL.md",
    "sourceUrl": "https://github.com/thetharparkarpilani/ladoorganics/blob/main/.agents/skills/agent-memory-codebase-intelligence/SKILL.md",
    "targetAgents": [
      "central-manager",
      "website-operations"
    ],
    "version": 1,
    "executionMode": "instruction_reference",
    "referenceOnly": true,
    "modelRequiredForListing": false
  },
  {
    "id": "auth-admin",
    "name": "Auth Admin",
    "description": "Diagnose and maintain Google OAuth, Supabase sessions, protected admin routes, roles and admin operations.",
    "sourcePath": ".agents/skills/auth-admin/SKILL.md",
    "sourceUrl": "https://github.com/thetharparkarpilani/ladoorganics/blob/main/.agents/skills/auth-admin/SKILL.md",
    "targetAgents": [
      "website-operations",
      "quality-compliance"
    ],
    "version": 1,
    "executionMode": "instruction_reference",
    "referenceOnly": true,
    "modelRequiredForListing": false
  },
  {
    "id": "backend-database-security",
    "name": "Backend Database Security",
    "description": "Build and investigate Lado Organics APIs, Supabase/PostgreSQL schema, migrations, authorization, privacy and security controls.",
    "sourcePath": ".agents/skills/backend-database-security/SKILL.md",
    "sourceUrl": "https://github.com/thetharparkarpilani/ladoorganics/blob/main/.agents/skills/backend-database-security/SKILL.md",
    "targetAgents": [
      "website-operations",
      "quality-compliance"
    ],
    "version": 1,
    "executionMode": "instruction_reference",
    "referenceOnly": true,
    "modelRequiredForListing": false
  },
  {
    "id": "billing-pricing-revenue-ops",
    "name": "Billing Pricing Revenue Ops",
    "description": "Analyze billing, pricing, subscription, payment reconciliation and revenue operations for Lado Organics without changing live commercial settings.",
    "sourcePath": ".agents/skills/billing-pricing-revenue-ops/SKILL.md",
    "sourceUrl": "https://github.com/thetharparkarpilani/ladoorganics/blob/main/.agents/skills/billing-pricing-revenue-ops/SKILL.md",
    "targetAgents": [
      "finance-analyst",
      "sales-manager"
    ],
    "version": 1,
    "executionMode": "instruction_reference",
    "referenceOnly": true,
    "modelRequiredForListing": false
  },
  {
    "id": "brand-assets-imagery",
    "name": "Brand Assets Imagery",
    "description": "Protect and correctly display Lado Organics logos, packaging photographs, farm imagery and brand assets.",
    "sourcePath": ".agents/skills/brand-assets-imagery/SKILL.md",
    "sourceUrl": "https://github.com/thetharparkarpilani/ladoorganics/blob/main/.agents/skills/brand-assets-imagery/SKILL.md",
    "targetAgents": [
      "marketing-manager",
      "product-manager"
    ],
    "version": 1,
    "executionMode": "instruction_reference",
    "referenceOnly": true,
    "modelRequiredForListing": false
  },
  {
    "id": "commerce-architecture-operations",
    "name": "Commerce Architecture Operations",
    "description": "Evaluate and improve Lado Organics commerce architecture, catalogue, inventory, fulfilment and order workflows without unnecessary platform replacement.",
    "sourcePath": ".agents/skills/commerce-architecture-operations/SKILL.md",
    "sourceUrl": "https://github.com/thetharparkarpilani/ladoorganics/blob/main/.agents/skills/commerce-architecture-operations/SKILL.md",
    "targetAgents": [
      "order-manager",
      "inventory-manager",
      "shipping-manager",
      "product-manager"
    ],
    "version": 1,
    "executionMode": "instruction_reference",
    "referenceOnly": true,
    "modelRequiredForListing": false
  },
  {
    "id": "content-product-compliance",
    "name": "Content Product Compliance",
    "description": "Write and review Lado Organics product copy, category descriptions, food/non-food separation and regulatory-sensitive claims.",
    "sourcePath": ".agents/skills/content-product-compliance/SKILL.md",
    "sourceUrl": "https://github.com/thetharparkarpilani/ladoorganics/blob/main/.agents/skills/content-product-compliance/SKILL.md",
    "targetAgents": [
      "product-manager",
      "quality-compliance"
    ],
    "version": 1,
    "executionMode": "instruction_reference",
    "referenceOnly": true,
    "modelRequiredForListing": false
  },
  {
    "id": "customer-support-crm-sales",
    "name": "Customer Support Crm Sales",
    "description": "Design safe customer enquiry, support inbox, CRM pipeline, sales follow-up and appointment workflows for Lado Organics.",
    "sourcePath": ".agents/skills/customer-support-crm-sales/SKILL.md",
    "sourceUrl": "https://github.com/thetharparkarpilani/ladoorganics/blob/main/.agents/skills/customer-support-crm-sales/SKILL.md",
    "targetAgents": [
      "customer-support",
      "customer-follow-up",
      "sales-manager"
    ],
    "version": 1,
    "executionMode": "instruction_reference",
    "referenceOnly": true,
    "modelRequiredForListing": false
  },
  {
    "id": "homepage-conversion",
    "name": "Homepage Conversion",
    "description": "Design, improve and verify the Lado Organics homepage, brand welcome experience, shopping discovery and lead generation.",
    "sourcePath": ".agents/skills/homepage-conversion/SKILL.md",
    "sourceUrl": "https://github.com/thetharparkarpilani/ladoorganics/blob/main/.agents/skills/homepage-conversion/SKILL.md",
    "targetAgents": [
      "marketing-manager",
      "sales-manager",
      "customer-support"
    ],
    "version": 1,
    "executionMode": "instruction_reference",
    "referenceOnly": true,
    "modelRequiredForListing": false
  },
  {
    "id": "identity-authorization-review",
    "name": "Identity Authorization Review",
    "description": "Threat-model and test authentication, authorization, session boundaries, privacy and identity flows in the Lado Organics platform.",
    "sourcePath": ".agents/skills/identity-authorization-review/SKILL.md",
    "sourceUrl": "https://github.com/thetharparkarpilani/ladoorganics/blob/main/.agents/skills/identity-authorization-review/SKILL.md",
    "targetAgents": [
      "quality-compliance",
      "website-operations"
    ],
    "version": 1,
    "executionMode": "instruction_reference",
    "referenceOnly": true,
    "modelRequiredForListing": false
  },
  {
    "id": "integration-ai-cost-governance",
    "name": "Integration Ai Cost Governance",
    "description": "Evaluate APIs, MCP integrations, model routing and automation cost for Lado Organics with deterministic-first and approval-gated execution.",
    "sourcePath": ".agents/skills/integration-ai-cost-governance/SKILL.md",
    "sourceUrl": "https://github.com/thetharparkarpilani/ladoorganics/blob/main/.agents/skills/integration-ai-cost-governance/SKILL.md",
    "targetAgents": [
      "central-manager",
      "website-operations"
    ],
    "version": 1,
    "executionMode": "instruction_reference",
    "referenceOnly": true,
    "modelRequiredForListing": false
  },
  {
    "id": "marketing-growth-analytics",
    "name": "Marketing Growth Analytics",
    "description": "Improve Lado Organics positioning, copywriting, conversion rate, lead generation, lifecycle marketing and measurement using evidence.",
    "sourcePath": ".agents/skills/marketing-growth-analytics/SKILL.md",
    "sourceUrl": "https://github.com/thetharparkarpilani/ladoorganics/blob/main/.agents/skills/marketing-growth-analytics/SKILL.md",
    "targetAgents": [
      "marketing-manager",
      "sales-manager"
    ],
    "version": 1,
    "executionMode": "instruction_reference",
    "referenceOnly": true,
    "modelRequiredForListing": false
  },
  {
    "id": "performance-accessibility-audit",
    "name": "Performance Accessibility Audit",
    "description": "Run evidence-based whole-site performance, accessibility, responsive and real-browser audits for Lado Organics.",
    "sourcePath": ".agents/skills/performance-accessibility-audit/SKILL.md",
    "sourceUrl": "https://github.com/thetharparkarpilani/ladoorganics/blob/main/.agents/skills/performance-accessibility-audit/SKILL.md",
    "targetAgents": [
      "website-operations"
    ],
    "version": 1,
    "executionMode": "instruction_reference",
    "referenceOnly": true,
    "modelRequiredForListing": false
  },
  {
    "id": "quality-release",
    "name": "Quality Release",
    "description": "Plan and execute code quality, CI, browser verification, regression testing and safe release for Lado Organics.",
    "sourcePath": ".agents/skills/quality-release/SKILL.md",
    "sourceUrl": "https://github.com/thetharparkarpilani/ladoorganics/blob/main/.agents/skills/quality-release/SKILL.md",
    "targetAgents": [
      "website-operations",
      "quality-compliance"
    ],
    "version": 1,
    "executionMode": "instruction_reference",
    "referenceOnly": true,
    "modelRequiredForListing": false
  },
  {
    "id": "research-market-intelligence",
    "name": "Research Market Intelligence",
    "description": "Conduct evidence-based market, competitor, customer sentiment, open-source and trend research for Lado Organics.",
    "sourcePath": ".agents/skills/research-market-intelligence/SKILL.md",
    "sourceUrl": "https://github.com/thetharparkarpilani/ladoorganics/blob/main/.agents/skills/research-market-intelligence/SKILL.md",
    "targetAgents": [
      "marketing-manager",
      "sales-manager",
      "product-manager"
    ],
    "version": 1,
    "executionMode": "instruction_reference",
    "referenceOnly": true,
    "modelRequiredForListing": false
  },
  {
    "id": "reverse-engineering-feature-parity",
    "name": "Reverse Engineering Feature Parity",
    "description": "Analyze observable third-party product behaviour and public technical artifacts to inform Lado Organics feature design without copying proprietary code or bypassing protections.",
    "sourcePath": ".agents/skills/reverse-engineering-feature-parity/SKILL.md",
    "sourceUrl": "https://github.com/thetharparkarpilani/ladoorganics/blob/main/.agents/skills/reverse-engineering-feature-parity/SKILL.md",
    "targetAgents": [
      "website-operations"
    ],
    "version": 1,
    "executionMode": "instruction_reference",
    "referenceOnly": true,
    "modelRequiredForListing": false
  },
  {
    "id": "seo-accessibility-performance",
    "name": "Seo Accessibility Performance",
    "description": "Improve Lado Organics discoverability, accessible interaction, responsive performance and PWA reliability.",
    "sourcePath": ".agents/skills/seo-accessibility-performance/SKILL.md",
    "sourceUrl": "https://github.com/thetharparkarpilani/ladoorganics/blob/main/.agents/skills/seo-accessibility-performance/SKILL.md",
    "targetAgents": [
      "seo-manager",
      "website-operations"
    ],
    "version": 1,
    "executionMode": "instruction_reference",
    "referenceOnly": true,
    "modelRequiredForListing": false
  },
  {
    "id": "seo-geo-content-research",
    "name": "Seo Geo Content Research",
    "description": "Audit and improve Lado Organics technical SEO, local search, structured data, AI-search discoverability and evidence-backed content.",
    "sourcePath": ".agents/skills/seo-geo-content-research/SKILL.md",
    "sourceUrl": "https://github.com/thetharparkarpilani/ladoorganics/blob/main/.agents/skills/seo-geo-content-research/SKILL.md",
    "targetAgents": [
      "seo-manager",
      "marketing-manager"
    ],
    "version": 1,
    "executionMode": "instruction_reference",
    "referenceOnly": true,
    "modelRequiredForListing": false
  },
  {
    "id": "spec-driven-development",
    "name": "Spec Driven Development",
    "description": "Turn Lado Organics requests into evidence-based specifications, plans, small implementation steps and verified acceptance criteria before coding.",
    "sourcePath": ".agents/skills/spec-driven-development/SKILL.md",
    "sourceUrl": "https://github.com/thetharparkarpilani/ladoorganics/blob/main/.agents/skills/spec-driven-development/SKILL.md",
    "targetAgents": [
      "central-manager",
      "website-operations"
    ],
    "version": 1,
    "executionMode": "instruction_reference",
    "referenceOnly": true,
    "modelRequiredForListing": false
  },
  {
    "id": "storefront-commerce",
    "name": "Storefront Commerce",
    "description": "Maintain the Lado Organics shop, catalogue, product details, cart, checkout and customer order journey.",
    "sourcePath": ".agents/skills/storefront-commerce/SKILL.md",
    "sourceUrl": "https://github.com/thetharparkarpilani/ladoorganics/blob/main/.agents/skills/storefront-commerce/SKILL.md",
    "targetAgents": [
      "customer-support",
      "order-manager",
      "inventory-manager"
    ],
    "version": 1,
    "executionMode": "instruction_reference",
    "referenceOnly": true,
    "modelRequiredForListing": false
  },
  {
    "id": "ui-design-system-motion",
    "name": "Ui Design System Motion",
    "description": "Design and implement consistent premium Lado Organics interfaces, reusable components, responsive layouts and purposeful motion.",
    "sourcePath": ".agents/skills/ui-design-system-motion/SKILL.md",
    "sourceUrl": "https://github.com/thetharparkarpilani/ladoorganics/blob/main/.agents/skills/ui-design-system-motion/SKILL.md",
    "targetAgents": [
      "website-operations"
    ],
    "version": 1,
    "executionMode": "instruction_reference",
    "referenceOnly": true,
    "modelRequiredForListing": false
  },
  {
    "id": "video-motion-content",
    "name": "Video Motion Content",
    "description": "Plan and produce branded motion graphics, product explainers and short-form video assets for Lado Organics.",
    "sourcePath": ".agents/skills/video-motion-content/SKILL.md",
    "sourceUrl": "https://github.com/thetharparkarpilani/ladoorganics/blob/main/.agents/skills/video-motion-content/SKILL.md",
    "targetAgents": [
      "social-media-manager",
      "marketing-manager"
    ],
    "version": 1,
    "executionMode": "instruction_reference",
    "referenceOnly": true,
    "modelRequiredForListing": false
  },
  {
    "id": "owner-orchestrator",
    "name": "Owner Orchestrator",
    "description": "Use this skill when acting as the Lead Agent for the Lado Organics Owner to plan work, run parallel multi-domain audits, or delegate tasks across the five Owner subagents (Orders & Inventory, Customer Care & Community, Farm & Bhunga Ops, Storefront & SEO/GEO, and Engineering & Release QA).",
    "sourcePath": ".agents/plugins/lado-owner-agents/skills/owner-orchestrator/SKILL.md",
    "sourceUrl": "https://github.com/thetharparkarpilani/ladoorganics/blob/main/.agents/plugins/lado-owner-agents/skills/owner-orchestrator/SKILL.md",
    "targetAgents": [
      "central-manager"
    ],
    "version": 1,
    "executionMode": "instruction_reference",
    "referenceOnly": true,
    "modelRequiredForListing": false
  }
];

export const LADO_REFERENCE_SKILL_GUIDES: readonly LadoReferenceSkillGuide[] = guides;
