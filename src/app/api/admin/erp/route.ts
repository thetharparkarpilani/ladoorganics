import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getAdminActor } from "@/lib/admin-auth";
import { enforceRateLimit } from "@/lib/rate-limit";
import { computeBilonaBatchMetrics, needsSupplierReorder } from "@/lib/erp-calc";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const noStoreHeaders = { "Cache-Control": "private, no-store, max-age=0" };
const CATTLE_STATUSES = new Set(["lactating", "dry", "calf", "retired"]);
const MILK_SESSIONS = new Set(["morning", "evening"]);
const PURCHASE_CATEGORIES = new Set(["jars", "labels", "fodder", "packaging", "botanicals", "other"]);
const PAYMENT_STATUSES = new Set(["pending", "paid"]);
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function isMissingTableError(error: unknown): boolean {
  const code = (error as { code?: string } | null)?.code;
  return code === "42P01";
}

function cleanText(value: unknown, max: number): string {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

function positiveNum(value: unknown, min = 0): number | null {
  const n = Number(value);
  return Number.isFinite(n) && n >= min ? n : null;
}

export async function GET(req: NextRequest) {
  const actor = await getAdminActor(req, "operations");
  if (!actor) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const limited = await enforceRateLimit(req, "admin_erp_read", 60, 300);
  if (limited) return limited;

  try {
    const [cattleRes, milkRes, batchRes, purchaseRes] = await Promise.all([
      db.query(
        `SELECT id, tag_code, name, breed, status, birth_date, health_notes, created_at
           FROM public.farm_cattle
          ORDER BY status ASC, name ASC
          LIMIT 200`
      ),
      db.query(
        `SELECT m.id, m.cattle_id, c.name AS cattle_name, c.tag_code, m.log_date, m.session,
                m.yield_litres, m.fat_percent, m.notes, m.created_at
           FROM public.farm_milk_logs m
           LEFT JOIN public.farm_cattle c ON c.id = m.cattle_id
          ORDER BY m.log_date DESC, m.created_at DESC
          LIMIT 100`
      ),
      db.query(
        `SELECT id, batch_code, batch_date, milk_litres, ghee_litres, jar_count,
                milk_cost_inr, packaging_cost_inr, labour_fuel_cost_inr, shipping_avg_inr,
                selling_price_per_jar_inr, notes, created_at
           FROM public.bilona_batches
          ORDER BY batch_date DESC, created_at DESC
          LIMIT 60`
      ),
      db.query(
        `SELECT id, item_name, category, supplier_name, quantity, unit, unit_cost_inr,
                total_cost_inr, reorder_level, payment_status, invoice_ref, purchased_at, notes
           FROM public.purchase_ledger
          ORDER BY purchased_at DESC, created_at DESC
          LIMIT 100`
      ),
    ]);

    const batches = batchRes.rows.map((row) => ({
      ...row,
      metrics: computeBilonaBatchMetrics({
        milkLitres: Number(row.milk_litres),
        gheeLitres: Number(row.ghee_litres),
        jarCount: Number(row.jar_count),
        milkCostInr: Number(row.milk_cost_inr),
        packagingCostInr: Number(row.packaging_cost_inr),
        labourFuelCostInr: Number(row.labour_fuel_cost_inr),
        shippingAvgInr: Number(row.shipping_avg_inr),
        sellingPricePerJarInr: Number(row.selling_price_per_jar_inr),
      }),
    }));

    const purchases = purchaseRes.rows.map((row) => ({
      ...row,
      needsReorder: needsSupplierReorder(
        Number(row.quantity),
        row.reorder_level === null ? null : Number(row.reorder_level)
      ),
    }));

    const nowMs = Date.now();
    const thirtyDaysAgoMs = nowMs - 30 * 24 * 60 * 60 * 1000;
    const milk30dLitres = milkRes.rows.reduce((sum, r) => {
      const dt = new Date(String(r.log_date)).getTime();
      return dt >= thirtyDaysAgoMs ? sum + Number(r.yield_litres || 0) : sum;
    }, 0);
    const avgRatio =
      batches.length > 0
        ? batches.reduce((sum, b) => sum + b.metrics.milkToGheeRatio, 0) / batches.length
        : 0;
    const avgMarginPct =
      batches.length > 0
        ? batches.reduce((sum, b) => sum + b.metrics.marginPercent, 0) / batches.length
        : 0;
    const pendingPayablesInr = purchases
      .filter((p) => p.payment_status === "pending")
      .reduce((sum, p) => sum + Number(p.total_cost_inr || 0), 0);

    return NextResponse.json(
      {
        migrationPending: false,
        cattle: cattleRes.rows,
        milkLogs: milkRes.rows,
        batches,
        purchases,
        summary: {
          herdCount: cattleRes.rows.length,
          milk30dLitres: Math.round(milk30dLitres * 100) / 100,
          avgBilonaRatio: Math.round(avgRatio * 100) / 100,
          avgMarginPercent: Math.round(avgMarginPct * 100) / 100,
          pendingPayablesInr: Math.round(pendingPayablesInr * 100) / 100,
          reorderAlerts: purchases.filter((p) => p.needsReorder).length,
        },
      },
      { headers: { "Cache-Control": "private, no-store" } }
    );
  } catch (error) {
    if (isMissingTableError(error)) {
      return NextResponse.json(
        {
          migrationPending: true,
          cattle: [],
          milkLogs: [],
          batches: [],
          purchases: [],
          summary: {
            herdCount: 0,
            milk30dLitres: 0,
            avgBilonaRatio: 0,
            avgMarginPercent: 0,
            pendingPayablesInr: 0,
            reorderAlerts: 0,
          },
        },
        { headers: { "Cache-Control": "private, no-store" } }
      );
    }
    console.error("ERP read failed:", error);
    return NextResponse.json({ error: "Could not load Farm ERP records." }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  const actor = await getAdminActor(req, "operations");
  if (!actor) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const limited = await enforceRateLimit(req, "admin_erp_write", 40, 300);
  if (limited) return limited;

  let body: Record<string, unknown>;
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const kind = cleanText(body.kind, 32);

  try {
    if (kind === "cattle") {
      const tagCode = cleanText(body.tagCode, 40).toUpperCase();
      const name = cleanText(body.name, 80);
      const breed = cleanText(body.breed, 60) || "Tharparkar";
      const status = cleanText(body.status, 20) || "lactating";
      const birthDate = cleanText(body.birthDate, 10);
      const healthNotes = cleanText(body.healthNotes, 500) || null;
      if (!tagCode || !name || !CATTLE_STATUSES.has(status)) {
        return NextResponse.json({ error: "Tag code, name, and valid status are required." }, { status: 400 });
      }
      const res = await db.query(
        `INSERT INTO public.farm_cattle (tag_code, name, breed, status, birth_date, health_notes)
         VALUES ($1, $2, $3, $4, $5::date, $6)
         RETURNING *`,
        [tagCode, name, breed, status, DATE_RE.test(birthDate) ? birthDate : null, healthNotes]
      );
      await db.query(
        "INSERT INTO public.audit_logs(action, entity_type, entity_id, metadata) VALUES('ERP_CATTLE_CREATED','farm_cattle',$1,$2::jsonb)",
        [res.rows[0].id, JSON.stringify({ tagCode, name, status, actor: actor.email })]
      ).catch((err) => console.error("ERP cattle audit log failed:", err));
      return NextResponse.json({ ok: true, record: res.rows[0] }, { status: 201, headers: noStoreHeaders });
    }

    if (kind === "milk") {
      const rawCattleId = cleanText(body.cattleId, 40);
      const cattleId = rawCattleId && UUID_RE.test(rawCattleId) ? rawCattleId : null;
      const logDate = cleanText(body.logDate, 10);
      const session = cleanText(body.session, 16);
      const yieldLitres = positiveNum(body.yieldLitres, 0.05);
      const fatPercent = body.fatPercent === "" || body.fatPercent == null ? null : positiveNum(body.fatPercent, 0);
      const notes = cleanText(body.notes, 300) || null;
      if (!MILK_SESSIONS.has(session) || yieldLitres === null || yieldLitres > 1000 || (fatPercent !== null && fatPercent > 20)) {
        return NextResponse.json({ error: "Valid session (morning/evening), yield litres (0.05–1000), and fat % (0–20) are required." }, { status: 400, headers: noStoreHeaders });
      }
      const res = await db.query(
        `INSERT INTO public.farm_milk_logs (cattle_id, log_date, session, yield_litres, fat_percent, notes, recorded_by)
         VALUES ($1::uuid, COALESCE($2::date, CURRENT_DATE), $3, $4, $5, $6, $7)
         RETURNING *`,
        [cattleId, DATE_RE.test(logDate) ? logDate : null, session, yieldLitres, fatPercent, notes, actor.email]
      );
      await db.query(
        "INSERT INTO public.audit_logs(action, entity_type, entity_id, metadata) VALUES('ERP_MILK_LOGGED','farm_milk_log',$1,$2::jsonb)",
        [res.rows[0].id, JSON.stringify({ cattleId, session, yieldLitres, fatPercent, actor: actor.email })]
      ).catch((err) => console.error("ERP milk audit log failed:", err));
      return NextResponse.json({ ok: true, record: res.rows[0] }, { status: 201, headers: noStoreHeaders });
    }

    if (kind === "batch") {
      const batchCode = cleanText(body.batchCode, 50).toUpperCase();
      const batchDate = cleanText(body.batchDate, 10);
      const milkLitres = positiveNum(body.milkLitres, 0.1);
      const gheeLitres = positiveNum(body.gheeLitres, 0.05);
      const jarCount = positiveNum(body.jarCount, 1);
      const milkCost = positiveNum(body.milkCostInr, 0) ?? 0;
      const packCost = positiveNum(body.packagingCostInr, 0) ?? 0;
      const labourCost = positiveNum(body.labourFuelCostInr, 0) ?? 0;
      const shippingAvg = positiveNum(body.shippingAvgInr, 0) ?? 0;
      const sellingPrice = positiveNum(body.sellingPricePerJarInr, 0) ?? 0;
      const notes = cleanText(body.notes, 400) || null;
      if (!batchCode || milkLitres === null || gheeLitres === null || jarCount === null) {
        return NextResponse.json({ error: "Batch code, milk litres, ghee litres, and jar count are required." }, { status: 400, headers: noStoreHeaders });
      }
      const res = await db.query(
        `INSERT INTO public.bilona_batches
         (batch_code, batch_date, milk_litres, ghee_litres, jar_count, milk_cost_inr,
          packaging_cost_inr, labour_fuel_cost_inr, shipping_avg_inr, selling_price_per_jar_inr, notes, created_by)
         VALUES ($1, COALESCE($2::date, CURRENT_DATE), $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
         RETURNING *`,
        [
          batchCode,
          DATE_RE.test(batchDate) ? batchDate : null,
          milkLitres,
          gheeLitres,
          Math.floor(jarCount),
          milkCost,
          packCost,
          labourCost,
          shippingAvg,
          sellingPrice,
          notes,
          actor.email,
        ]
      );
      await db.query(
        "INSERT INTO public.audit_logs(action, entity_type, entity_id, metadata) VALUES('ERP_BILONA_BATCH_CREATED','bilona_batch',$1,$2::jsonb)",
        [res.rows[0].id, JSON.stringify({ batchCode, milkLitres, gheeLitres, jarCount: Math.floor(jarCount), actor: actor.email })]
      ).catch((err) => console.error("ERP batch audit log failed:", err));
      return NextResponse.json({ ok: true, record: res.rows[0] }, { status: 201, headers: noStoreHeaders });
    }

    if (kind === "purchase") {
      const itemName = cleanText(body.itemName, 120);
      const category = cleanText(body.category, 30);
      const supplierName = cleanText(body.supplierName, 120);
      const quantity = positiveNum(body.quantity, 0.01);
      const unit = cleanText(body.unit, 24) || "units";
      const unitCost = positiveNum(body.unitCostInr, 0);
      const reorderLevel = body.reorderLevel === "" || body.reorderLevel == null ? null : positiveNum(body.reorderLevel, 0);
      const paymentStatus = cleanText(body.paymentStatus, 16) || "pending";
      const invoiceRef = cleanText(body.invoiceRef, 60) || null;
      const purchasedAt = cleanText(body.purchasedAt, 10);
      const notes = cleanText(body.notes, 400) || null;
      if (
        !itemName ||
        !supplierName ||
        !PURCHASE_CATEGORIES.has(category) ||
        !PAYMENT_STATUSES.has(paymentStatus) ||
        quantity === null ||
        unitCost === null
      ) {
        return NextResponse.json({ error: "Item, category, supplier, quantity, and unit cost are required." }, { status: 400, headers: noStoreHeaders });
      }
      if (paymentStatus === "paid") {
        const financeActor = await getAdminActor(req, "finance");
        if (!financeActor) {
          return NextResponse.json({ error: "Finance access is required to record a purchase as paid." }, { status: 403, headers: noStoreHeaders });
        }
      }
      const totalCost = Math.round(quantity * unitCost * 100) / 100;
      const res = await db.query(
        `INSERT INTO public.purchase_ledger
         (item_name, category, supplier_name, quantity, unit, unit_cost_inr, total_cost_inr,
          reorder_level, payment_status, invoice_ref, purchased_at, notes, created_by)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, COALESCE($11::date, CURRENT_DATE), $12, $13)
         RETURNING *`,
        [
          itemName,
          category,
          supplierName,
          quantity,
          unit,
          unitCost,
          totalCost,
          reorderLevel,
          paymentStatus,
          invoiceRef,
          DATE_RE.test(purchasedAt) ? purchasedAt : null,
          notes,
          actor.email,
        ]
      );
      await db.query(
        "INSERT INTO public.audit_logs(action, entity_type, entity_id, metadata) VALUES('ERP_PURCHASE_CREATED','purchase_ledger',$1,$2::jsonb)",
        [res.rows[0].id, JSON.stringify({ itemName, category, supplierName, totalCost, paymentStatus, invoiceRef, actor: actor.email })]
      ).catch((err) => console.error("ERP purchase audit log failed:", err));
      return NextResponse.json({ ok: true, record: res.rows[0] }, { status: 201, headers: noStoreHeaders });
    }

    return NextResponse.json({ error: "Unsupported ERP record type." }, { status: 400, headers: noStoreHeaders });
  } catch (error) {
    if (isMissingTableError(error)) {
      return NextResponse.json(
        { error: "Apply migration 048_erp_herd_bom_purchases.sql in Supabase first." },
        { status: 503 }
      );
    }
    const pgCode = (error as { code?: string } | null)?.code;
    if (pgCode === "23505") {
      return NextResponse.json({ error: "That tag code or batch code already exists." }, { status: 409 });
    }
    console.error("ERP write failed:", error);
    return NextResponse.json({ error: "Could not save ERP record." }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  const baseActor = await getAdminActor(req, "operations");
  if (!baseActor) return NextResponse.json({ error: "Unauthorized" }, { status: 401, headers: noStoreHeaders });
  const actor = await getAdminActor(req, "finance");
  if (!actor) return NextResponse.json({ error: "Finance access required." }, { status: 403, headers: noStoreHeaders });

  const limited = await enforceRateLimit(req, "admin_erp_write", 40, 300);
  if (limited) return limited;

  let body: Record<string, unknown>;
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const id = cleanText(body.id, 40);
  const paymentStatus = cleanText(body.paymentStatus, 16);
  if (!UUID_RE.test(id) || !PAYMENT_STATUSES.has(paymentStatus)) {
    return NextResponse.json({ error: "Valid purchase ID and payment status required." }, { status: 400 });
  }

  try {
    const res = await db.query(
      `UPDATE public.purchase_ledger SET payment_status = $2 WHERE id = $1::uuid RETURNING *`,
      [id, paymentStatus]
    );
    if (!res.rows[0]) return NextResponse.json({ error: "Purchase record not found." }, { status: 404, headers: noStoreHeaders });
    await db.query(
      "INSERT INTO public.audit_logs(action, entity_type, entity_id, metadata) VALUES('ERP_PURCHASE_PAYMENT_UPDATED','purchase_ledger',$1,$2::jsonb)",
      [id, JSON.stringify({ paymentStatus, actor: actor.email })]
    ).catch((err) => console.error("ERP payment audit log failed:", err));
    return NextResponse.json({ ok: true, record: res.rows[0] }, { headers: noStoreHeaders });
  } catch (error) {
    console.error("ERP purchase update failed:", error);
    return NextResponse.json({ error: "Could not update purchase record." }, { status: 500, headers: noStoreHeaders });
  }
}
