import { LADO_CUSTOMER_SKILL_CATALOG } from "@/lib/lado-customer-skills";

const registeredSkillIds = new Set(LADO_CUSTOMER_SKILL_CATALOG.map((skill) => skill.id));

export type LadoCustomerResolver<T> = () => T | Promise<T>;

/**
 * The single dispatch boundary for customer-facing deterministic resolvers.
 * The resolver is invoked only when its skill ID is registered in the published
 * catalogue. It deliberately has no provider, network, database, or side-effect
 * dependency: callers supply the already-scoped local resolver.
 */
export async function dispatchLadoCustomerSkillResolver<T>(
  skillId: string,
  resolver: LadoCustomerResolver<T>,
): Promise<T | null> {
  if (typeof skillId !== "string" || !registeredSkillIds.has(skillId) || typeof resolver !== "function") {
    return null;
  }
  return await resolver();
}

export function isRegisteredLadoCustomerSkill(skillId: string): boolean {
  return typeof skillId === "string" && registeredSkillIds.has(skillId);
}
