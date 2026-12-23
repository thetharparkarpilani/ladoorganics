const DELIVERY_OFFSET_DAYS = 10;
const INDIA_TIME_ZONE = "Asia/Kolkata";

/** Returns the calendar date ten days after the saved order date in India. */
export function getEstimatedDeliveryDate(createdAt: Date | string): string {
  const timestamp = new Date(createdAt);
  if (Number.isNaN(timestamp.getTime())) throw new Error("The saved order timestamp is invalid.");

  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: INDIA_TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(timestamp);
  const part = (type: string) => parts.find((entry) => entry.type === type)?.value || "";
  const year = Number(part("year"));
  const month = Number(part("month"));
  const day = Number(part("day"));
  if (!year || !month || !day) throw new Error("The saved order date could not be calculated.");

  return new Date(Date.UTC(year, month - 1, day + DELIVERY_OFFSET_DAYS)).toISOString().slice(0, 10);
}

/** Validates a real YYYY-MM-DD calendar date, not just its shape. */
export function isValidIsoDateOnly(value: unknown): value is string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(value + "T00:00:00.000Z");
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}
