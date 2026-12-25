export interface BilonaCostInput {
  milkLitres: number;
  gheeLitres: number;
  jarCount: number;
  milkCostInr: number;
  packagingCostInr: number;
  labourFuelCostInr: number;
  shippingAvgInr: number;
  sellingPricePerJarInr: number;
}

export interface BilonaCostBreakdown {
  milkToGheeRatio: number;
  totalProductionCostInr: number;
  productionCostPerJarInr: number;
  landedCostPerJarInr: number;
  profitPerJarInr: number;
  marginPercent: number;
  batchProfitInr: number;
}

export function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

/** Compute exact Bilona conversion yield and true unit margin per jar. */
export function computeBilonaBatchMetrics(input: BilonaCostInput): BilonaCostBreakdown {
  const safeMilk = Math.max(0, Number(input.milkLitres) || 0);
  const safeGhee = Math.max(0.0001, Number(input.gheeLitres) || 0);
  const safeJars = Math.max(1, Math.floor(Number(input.jarCount) || 1));
  const milkCost = Math.max(0, Number(input.milkCostInr) || 0);
  const packCost = Math.max(0, Number(input.packagingCostInr) || 0);
  const labourCost = Math.max(0, Number(input.labourFuelCostInr) || 0);
  const shipAvg = Math.max(0, Number(input.shippingAvgInr) || 0);
  const sellPrice = Math.max(0, Number(input.sellingPricePerJarInr) || 0);

  const totalProductionCost = milkCost + packCost + labourCost;
  const productionCostPerJar = totalProductionCost / safeJars;
  const landedCostPerJar = productionCostPerJar + shipAvg;
  const profitPerJar = sellPrice - landedCostPerJar;
  const marginPercent = sellPrice > 0 ? (profitPerJar / sellPrice) * 100 : 0;

  return {
    milkToGheeRatio: round2(safeMilk / safeGhee),
    totalProductionCostInr: round2(totalProductionCost),
    productionCostPerJarInr: round2(productionCostPerJar),
    landedCostPerJarInr: round2(landedCostPerJar),
    profitPerJarInr: round2(profitPerJar),
    marginPercent: round2(marginPercent),
    batchProfitInr: round2(profitPerJar * safeJars),
  };
}

/** Determine whether a purchase ledger item has reached or fallen below its reorder threshold. */
export function needsSupplierReorder(quantity: number, reorderLevel: number | null | undefined): boolean {
  if (reorderLevel === null || reorderLevel === undefined) return false;
  return Number.isFinite(reorderLevel) && reorderLevel > 0 && Number(quantity) <= Number(reorderLevel);
}
