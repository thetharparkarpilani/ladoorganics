/**
 * Combined barrel of all 16 deep, n8n-style workflows (8 Website + 8 Admin/ERP/AI/Growth).
 */
import type { KnowledgeWorkflowSeed } from "./knowledge-hub-types.ts";
import { WEBSITE_KNOWLEDGE_WORKFLOWS } from "./knowledge-hub-workflows-website.ts";
import { ADMIN_KNOWLEDGE_WORKFLOWS } from "./knowledge-hub-workflows-admin.ts";

export const STARTER_KNOWLEDGE_WORKFLOWS: KnowledgeWorkflowSeed[] = [
  ...WEBSITE_KNOWLEDGE_WORKFLOWS,
  ...ADMIN_KNOWLEDGE_WORKFLOWS,
];
