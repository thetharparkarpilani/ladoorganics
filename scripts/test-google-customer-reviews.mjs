import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { getEstimatedDeliveryDate, isValidIsoDateOnly } from "../src/lib/order-delivery-estimate.ts";

test("estimated delivery is ten India-calendar days after the saved order date", () => {
  assert.equal(getEstimatedDeliveryDate("2026-12-23T12:00:00.000Z"), "2027-01-02");
  assert.equal(getEstimatedDeliveryDate("2026-12-22T18:29:59.000Z"), "2027-01-01");
  assert.equal(getEstimatedDeliveryDate("2026-12-22T18:30:00.000Z"), "2027-01-02");
});

test("estimated delivery handles leap years and year boundaries", () => {
  assert.equal(getEstimatedDeliveryDate("2024-02-28T06:00:00.000Z"), "2024-03-09");
  assert.equal(getEstimatedDeliveryDate("2024-02-29T06:00:00.000Z"), "2024-03-10");
  assert.equal(getEstimatedDeliveryDate("2026-12-31T06:00:00.000Z"), "2027-01-10");
});

test("invalid timestamps are rejected rather than generating a false delivery promise", () => {
  assert.throws(() => getEstimatedDeliveryDate("not-a-date"), /timestamp is invalid/);
  assert.throws(() => getEstimatedDeliveryDate(new Date(Number.NaN)), /timestamp is invalid/);
});

test("ISO delivery dates must be real calendar dates", () => {
  assert.equal(isValidIsoDateOnly("2027-01-02"), true);
  assert.equal(isValidIsoDateOnly("2027-02-29"), false);
  assert.equal(isValidIsoDateOnly("2027-13-01"), false);
  assert.equal(isValidIsoDateOnly("2027-1-02"), false);
  assert.equal(isValidIsoDateOnly(null), false);
});

test("Google Customer Reviews uses the approved merchant and order-delivery opt-in contract", async () => {
  const component = await readFile(new URL("../src/components/GoogleCustomerReviews.tsx", import.meta.url), "utf8");
  const layout = await readFile(new URL("../src/app/layout.tsx", import.meta.url), "utf8");
  const orders = await readFile(new URL("../src/app/api/orders/route.ts", import.meta.url), "utf8");
  const checkout = await readFile(new URL("../src/components/ManualCheckout.tsx", import.meta.url), "utf8");

  assert.match(component, /GOOGLE_MERCHANT_ID = 5939838360/);
  assert.match(component, /surveyoptin/);
  assert.match(component, /delivery_country: "IN"/);
  assert.match(component, /estimated_delivery_date: estimatedDeliveryDate/);
  assert.match(component, /opt_in_style: "BOTTOM_RIGHT_DIALOG"/);
  assert.match(layout, /GoogleCustomerReviewsBadge/);
  assert.match(orders, /getEstimatedDeliveryDate\(insertedOrder\.rows\[0\]\.created_at\)/);
  assert.match(orders, /getEstimatedDeliveryDate\(existing\.rows\[0\]\.created_at\)/);
  assert.match(checkout, /GoogleCustomerReviewsOptIn/);
  assert.match(checkout, /customerEmail/);
});
