import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { getEstimatedDeliveryDate, isGoogleReviewsEligible } from "../src/lib/order-delivery.ts";

test("calculates delivery date using India local calendar date across leap day", () => {
  assert.equal(getEstimatedDeliveryDate("2024-02-20T18:29:59.000Z"), "2024-03-01");
  assert.equal(getEstimatedDeliveryDate("2024-02-20T18:30:00.000Z"), "2024-03-02");
});

test("calculates delivery date across month and year boundaries", () => {
  assert.equal(getEstimatedDeliveryDate("2026-12-23T00:00:00.000Z"), "2027-01-02");
  assert.equal(getEstimatedDeliveryDate("2026-01-25T18:30:00.000Z"), "2026-02-05");
});

test("accepts Date objects and rejects invalid persisted timestamps", () => {
  assert.equal(getEstimatedDeliveryDate(new Date("2026-12-23T00:00:00.000Z")), "2027-01-02");
  assert.throws(() => getEstimatedDeliveryDate("not-a-date"), /timestamp is invalid/);
});

test("offers review opt-in only for a fresh COD order or completed Razorpay payment", () => {
  assert.equal(isGoogleReviewsEligible({ paymentMethod: "cash_on_delivery", paymentCompleted: false, idempotentReplay: false }), true);
  assert.equal(isGoogleReviewsEligible({ paymentMethod: "manual_upi", paymentCompleted: false, idempotentReplay: false }), false);
  assert.equal(isGoogleReviewsEligible({ paymentMethod: "razorpay", paymentCompleted: false, idempotentReplay: false }), false);
  assert.equal(isGoogleReviewsEligible({ paymentMethod: "razorpay", paymentCompleted: true, idempotentReplay: false }), true);
});

test("never repeats the Google survey opt-in for an idempotent checkout replay", () => {
  for (const paymentMethod of ["cash_on_delivery", "manual_upi", "razorpay"]) {
    assert.equal(isGoogleReviewsEligible({ paymentMethod, paymentCompleted: true, idempotentReplay: true }), false);
  }
});

test("order API returns the original persisted date on replay and new persisted date on creation", async () => {
  const route = await readFile(new URL("../src/app/api/orders/route.ts", import.meta.url), "utf8");
  assert.match(route, /created_at, guest_email FROM orders WHERE idempotency_key/);
  assert.match(route, /getEstimatedDeliveryDate\(existing\.rows\[0\]\.created_at\)/);
  assert.match(route, /isIdempotentReplay: true/);
  assert.match(route, /RETURNING created_at/);
  assert.match(route, /getEstimatedDeliveryDate\(insertedOrder\.rows\[0\]\.created_at\)/);
  assert.match(route, /isIdempotentReplay: false/);
});
