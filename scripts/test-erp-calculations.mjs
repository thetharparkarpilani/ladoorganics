import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { computeBilonaBatchMetrics, needsSupplierReorder } from "../src/lib/erp-calc.ts";

test("computeBilonaBatchMetrics computes exact ratio, unit cost, profit, and margin", () => {
  const result = computeBilonaBatchMetrics({
    milkLitres: 30,
    gheeLitres: 1,
    jarCount: 1,
    milkCostInr: 1800,
    packagingCostInr: 180,
    labourFuelCostInr: 350,
    shippingAvgInr: 160,
    sellingPricePerJarInr: 5000,
  });
  assert.equal(result.milkToGheeRatio, 30);
  assert.equal(result.totalProductionCostInr, 2330);
  assert.equal(result.landedCostPerJarInr, 2490);
  assert.equal(result.profitPerJarInr, 2510);
  assert.equal(result.marginPercent, 50.2);
  assert.equal(result.batchProfitInr, 2510);
});

test("needsSupplierReorder triggers accurately at or below reorder threshold", () => {
  assert.equal(needsSupplierReorder(20, 25), true);
  assert.equal(needsSupplierReorder(25, 25), true);
  assert.equal(needsSupplierReorder(26, 25), false);
  assert.equal(needsSupplierReorder(10, null), false);
  assert.equal(needsSupplierReorder(0, 0), false);
});

test("ERP migration enables RLS, revokes public roles, and API checks RBAC + rate limit", async () => {
  const sql = await readFile(new URL("../db/migrations/048_erp_herd_bom_purchases.sql", import.meta.url), "utf8");
  const route = await readFile(new URL("../src/app/api/admin/erp/route.ts", import.meta.url), "utf8");
  for (const tbl of ["farm_cattle", "farm_milk_logs", "bilona_batches", "purchase_ledger"]) {
    assert.match(sql, new RegExp(`ALTER TABLE public\\.${tbl} ENABLE ROW LEVEL SECURITY`));
    assert.match(sql, new RegExp(`REVOKE ALL ON TABLE public\\.${tbl} FROM anon, authenticated`));
  }
  assert.match(route, /getAdminActor\(req, "operations"\)/);
  assert.match(route, /enforceRateLimit/);
  assert.match(route, /migrationPending: true/);
});

console.log("Lado Farm ERP contracts passed.");
