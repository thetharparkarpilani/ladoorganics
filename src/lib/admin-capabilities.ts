export type AdminRole = "owner" | "manager" | "orders" | "inventory" | "support" | "content" | "communications" | "viewer";
export type AdminCapability = "dashboard" | "analytics" | "operations" | "finance" | "inventory" | "support" | "content" | "communications" | "staff";

const ROLE_CAPABILITIES: Record<Exclude<AdminRole, "owner">, readonly AdminCapability[]> = {
  manager: ["dashboard", "analytics", "operations", "finance", "inventory", "support", "content", "communications", "staff"],
  orders: ["dashboard", "analytics", "operations"],
  inventory: ["dashboard", "analytics", "inventory"],
  support: ["dashboard", "support"],
  content: ["dashboard", "content"],
  communications: ["dashboard", "communications"],
  viewer: ["dashboard", "analytics"]
};

/** Pure RBAC policy shared by the request guard and deterministic role-matrix tests. */
export function hasAdminCapability(role: AdminRole, capability: AdminCapability): boolean {
  return role === "owner" || ROLE_CAPABILITIES[role].includes(capability);
}
