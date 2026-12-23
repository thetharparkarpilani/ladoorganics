export type GoogleReviewPaymentMethod = "cash_on_delivery" | "manual_upi" | "razorpay";

export function getEstimatedDeliveryDate(createdAt: Date | string): string {
  const orderTimestamp = new Date(createdAt);
  if (Number.isNaN(orderTimestamp.getTime())) throw new Error("The saved order timestamp is invalid.");
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(orderTimestamp);
  const part = (type: string) => parts.find((entry) => entry.type === type)?.value || "";
  const year = Number(part("year"));
  const month = Number(part("month"));
  const day = Number(part("day"));
  if (!year || !month || !day) throw new Error("The saved order date could not be calculated.");
  return new Date(Date.UTC(year, month - 1, day + 10)).toISOString().slice(0, 10);
}

export function isGoogleReviewsEligible(input: {
  paymentMethod: GoogleReviewPaymentMethod;
  paymentCompleted: boolean;
  idempotentReplay: boolean;
}): boolean {
  if (input.idempotentReplay) return false;
  return input.paymentMethod === "cash_on_delivery"
    || (input.paymentMethod === "razorpay" && input.paymentCompleted);
}
