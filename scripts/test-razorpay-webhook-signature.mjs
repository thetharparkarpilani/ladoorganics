import test from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import { verifyRazorpayWebhookSignature } from "../src/lib/razorpay-webhook-signature.ts";

const secret = "synthetic-test-webhook-secret";
const body = JSON.stringify({ event: "payment.captured", payload: { payment: { entity: { id: "pay_test_123", amount: 50000 } } } });
const signature = crypto.createHmac("sha256", secret).update(body).digest("hex");

test("accepts an authentic HMAC for the exact raw webhook body", () => {
  assert.equal(verifyRazorpayWebhookSignature(body, signature, secret), true);
});

test("rejects a changed body, wrong secret and altered signature", () => {
  assert.equal(verifyRazorpayWebhookSignature(body + " ", signature, secret), false);
  assert.equal(verifyRazorpayWebhookSignature(body, signature, "different-secret"), false);
  assert.equal(verifyRazorpayWebhookSignature(body, "0".repeat(64), secret), false);
});

test("fails closed for missing secrets, missing signatures and malformed hex", () => {
  assert.equal(verifyRazorpayWebhookSignature(body, signature, undefined), false);
  assert.equal(verifyRazorpayWebhookSignature(body, null, secret), false);
  for (const invalid of ["", "xyz", "abc", "0".repeat(63), "g".repeat(64), "0".repeat(66)]) {
    assert.equal(verifyRazorpayWebhookSignature(body, invalid, secret), false, invalid);
  }
});
