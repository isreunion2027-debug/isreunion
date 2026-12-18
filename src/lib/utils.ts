/** Small helpers safe for both server and client. */

/** Join class names, skipping falsy values. */
export function cn(...classes: Array<string | false | null | undefined>): string {
  return classes.filter(Boolean).join(" ");
}

/** Format whole Taka: 1000 -> "৳ 1,000" */
export function formatTaka(amount: number): string {
  return `৳ ${amount.toLocaleString("en-IN")}`;
}

/** "20 December 2026" in Bangladesh time. */
export function formatEventDate(iso: string): string {
  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "Asia/Dhaka",
  }).format(new Date(iso));
}

/** "9:00 AM" in Bangladesh time. */
export function formatEventTime(iso: string): string {
  return new Intl.DateTimeFormat("en-US", {
    hour: "numeric",
    minute: "2-digit",
    timeZone: "Asia/Dhaka",
  }).format(new Date(iso));
}

/**
 * Normalise a Bangladeshi mobile number to 01XXXXXXXXX.
 * Accepts +8801..., 8801..., 01..., with spaces or dashes. Returns null if it is not valid.
 */
export function normalizeBdPhone(input: string): string | null {
  const digits = input.replace(/[\s\-()]/g, "").replace(/^\+/, "");
  const local = digits.startsWith("880") ? digits.slice(2) : digits;
  return /^01[3-9]\d{8}$/.test(local) ? local : null;
}
