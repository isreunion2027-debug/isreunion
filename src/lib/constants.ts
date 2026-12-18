/** App-wide constants that are safe to use on both server and client. */

export const APP_NAME = "Homecoming — Reunion 2026";
export const REGISTRATION_CODE_PREFIX = "RU26";

/** Event timezone — all dates are shown in Bangladesh time. */
export const EVENT_TIMEZONE = "Asia/Dhaka";

/** `use cache` tags, invalidated by admin actions. Never put personal data in a tag. */
export const CACHE_TAGS = {
  eventSettings: "event-settings",
} as const;

/**
 * Photo upload rules.
 * - The member may pick a photo up to PHOTO_PICK_MAX_BYTES; the browser shrinks it before sending.
 * - The server accepts at most PHOTO_SERVER_MAX_BYTES (Vercel rejects request bodies over ~4.5 MB).
 */
export const PHOTO_PICK_MAX_BYTES = 15 * 1024 * 1024;
export const PHOTO_SERVER_MAX_BYTES = 4 * 1024 * 1024;
export const PHOTO_ALLOWED_MIME = ["image/jpeg", "image/png", "image/webp"] as const;

/** Bangladeshi mobile number after normalisation: 01 + operator digit 3-9 + 8 digits. */
export const BD_PHONE_REGEX = /^01[3-9]\d{8}$/;
