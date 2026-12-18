import "server-only";
import { randomInt } from "node:crypto";
import { headers } from "next/headers";
import { env } from "@/lib/env";
import { REGISTRATION_CODE_PREFIX } from "@/lib/constants";

/** No 0/O/1/I/L — easy to read out over the phone. */
const CODE_ALPHABET = "23456789ABCDEFGHJKMNPQRSTUVWXYZ";

/** Cryptographically random registration code, e.g. RU26-7KX9QD */
export function generateRegistrationCode(length = 6): string {
  let out = "";
  for (let i = 0; i < length; i++) out += CODE_ALPHABET[randomInt(CODE_ALPHABET.length)];
  return `${REGISTRATION_CODE_PREFIX}-${out}`;
}

/**
 * CSRF guard for Route Handlers (`/api/*`). Server Actions already check Origin themselves,
 * Route Handlers do not. Call this in every state-changing Route Handler (except gateway webhooks,
 * which are verified with the gateway's own validation API instead).
 */
export async function assertSameOrigin(): Promise<void> {
  const h = await headers();
  const origin = h.get("origin");
  const allowed = new URL(env().NEXT_PUBLIC_APP_URL).origin;
  if (!origin || origin !== allowed) {
    throw new Error("Cross-origin request blocked");
  }
}

/** Best-effort client IP for rate limiting and audit logs (Vercel sets x-forwarded-for). */
export async function getClientIp(): Promise<string> {
  const h = await headers();
  return h.get("x-forwarded-for")?.split(",")[0]?.trim() || h.get("x-real-ip") || "unknown";
}
