import crypto from "node:crypto";

/** Verify the exact raw Razorpay webhook body using a constant-time HMAC comparison. */
export function verifyRazorpayWebhookSignature(body: string, signature: string | null, secret: string | undefined): boolean {
  if (!secret || !signature || !/^[a-f0-9]{64}$/i.test(signature)) return false;
  const expected = crypto.createHmac("sha256", secret).update(body).digest();
  const supplied = Buffer.from(signature, "hex");
  return supplied.length === expected.length && crypto.timingSafeEqual(supplied, expected);
}
