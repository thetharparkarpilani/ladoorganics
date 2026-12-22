import test from "node:test";
import assert from "node:assert/strict";
import { hasAdminCapability, type AdminCapability, type AdminRole } from "../src/lib/admin-capabilities.ts";

const capabilities: AdminCapability[] = ["dashboard", "analytics", "operations", "finance", "inventory", "support", "content", "communications", "staff"];
const expected: Record<AdminRole, AdminCapability[]> = {
  owner: capabilities,
  manager: capabilities,
  orders: ["dashboard", "analytics", "operations"],
  inventory: ["dashboard", "analytics", "inventory"],
  support: ["dashboard", "support"],
  content: ["dashboard", "content"],
  communications: ["dashboard", "communications"],
  viewer: ["dashboard", "analytics"]
};

test("every staff role receives exactly its approved capability set", () => {
  for (const [role, allowed] of Object.entries(expected) as [AdminRole, AdminCapability[]][]) {
    for (const capability of capabilities) {
      assert.equal(hasAdminCapability(role, capability), allowed.includes(capability), `${role} -> ${capability}`);
    }
  }
});

test("least-privilege roles cannot mutate finance, staff or unrelated modules", () => {
  for (const role of ["orders", "inventory", "support", "content", "communications", "viewer"] as AdminRole[]) {
    assert.equal(hasAdminCapability(role, "finance"), false, role);
    assert.equal(hasAdminCapability(role, "staff"), false, role);
  }
});

test("owner and manager have full access while viewer remains read-scope only", () => {
  for (const capability of capabilities) {
    assert.equal(hasAdminCapability("owner", capability), true);
    assert.equal(hasAdminCapability("manager", capability), true);
  }
  assert.deepEqual(capabilities.filter(capability => hasAdminCapability("viewer", capability)), ["dashboard", "analytics"]);
});
