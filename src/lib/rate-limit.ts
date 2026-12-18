import "server-only";
import { Ratelimit } from "@upstash/ratelimit";
import { Redis } from "@upstash/redis";
import { env } from "@/lib/env";
import { logger } from "@/lib/logger";

/**
 * Rate limiting.
 * - Production: Upstash Redis (shared by every Vercel instance).
 * - Local development without Upstash: in-memory fallback (per process — NOT safe for production).
 */
type Rule = { limit: number; windowSec: number };

export const RATE_LIMITS = {
  register: { limit: 5, windowSec: 10 * 60 }, // 5 registrations / 10 min / IP
  paymentSubmit: { limit: 10, windowSec: 10 * 60 },
  statusLookup: { limit: 20, windowSec: 10 * 60 },
  adminLogin: { limit: 5, windowSec: 15 * 60 }, // per IP and per email
  adminTotp: { limit: 10, windowSec: 15 * 60 },
} satisfies Record<string, Rule>;

export type RateLimitName = keyof typeof RATE_LIMITS;

export type RateLimitResult = { success: boolean; retryAfterSec: number };

let upstash: Map<RateLimitName, Ratelimit> | null | undefined;

function getUpstash(): Map<RateLimitName, Ratelimit> | null {
  if (upstash !== undefined) return upstash;
  const { UPSTASH_REDIS_REST_URL, UPSTASH_REDIS_REST_TOKEN, NODE_ENV } = env();
  if (!UPSTASH_REDIS_REST_URL || !UPSTASH_REDIS_REST_TOKEN) {
    if (NODE_ENV === "production") {
      logger.warn("Upstash is not configured — using in-memory rate limiting, which is unreliable on serverless");
    }
    upstash = null;
    return upstash;
  }
  const redis = new Redis({ url: UPSTASH_REDIS_REST_URL, token: UPSTASH_REDIS_REST_TOKEN });
  upstash = new Map(
    (Object.entries(RATE_LIMITS) as Array<[RateLimitName, Rule]>).map(([name, rule]) => [
      name,
      new Ratelimit({
        redis,
        prefix: `rl:${name}`,
        limiter: Ratelimit.slidingWindow(rule.limit, `${rule.windowSec} s`),
      }),
    ]),
  );
  return upstash;
}

// In-memory fallback: name:key -> timestamps (ms)
const memory = new Map<string, number[]>();

function memoryLimit(name: RateLimitName, key: string): RateLimitResult {
  const { limit, windowSec } = RATE_LIMITS[name];
  const now = Date.now();
  const windowStart = now - windowSec * 1000;
  const id = `${name}:${key}`;
  const hits = (memory.get(id) ?? []).filter((t) => t > windowStart);
  if (hits.length >= limit) {
    memory.set(id, hits);
    return { success: false, retryAfterSec: Math.ceil((hits[0] + windowSec * 1000 - now) / 1000) };
  }
  hits.push(now);
  memory.set(id, hits);
  if (memory.size > 10_000) memory.clear(); // keep memory bounded
  return { success: true, retryAfterSec: 0 };
}

/** Check and consume one request for `key` (usually the client IP). */
export async function rateLimit(name: RateLimitName, key: string): Promise<RateLimitResult> {
  const limiters = getUpstash();
  if (!limiters) return memoryLimit(name, key);
  try {
    const res = await limiters.get(name)!.limit(key);
    return { success: res.success, retryAfterSec: Math.max(0, Math.ceil((res.reset - Date.now()) / 1000)) };
  } catch (error) {
    // Redis outage: fall back to memory rather than blocking every visitor
    logger.error("rate limiter unavailable", { error: String(error) });
    return memoryLimit(name, key);
  }
}
