import "server-only";
import { z } from "zod";

/**
 * Server-side environment variables, validated with Zod.
 * Import `env()` only in server code — the `server-only` import makes the build fail
 * if this file ever ends up in a Client Component bundle.
 *
 * Variables needed by later phases are optional for now and become required in the phase that uses them.
 */
const serverSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  NEXT_PUBLIC_APP_URL: z.url().default("http://localhost:3000"),

  // Database (Supabase): pooled for the app, direct for migrations
  DATABASE_URL: z.string().min(1, "DATABASE_URL is required"),
  DIRECT_URL: z.string().optional(),

  // Authentication (Phase 6)
  BETTER_AUTH_SECRET: z.string().min(32).optional(),

  // Supabase Storage (Phase 4) — service role key is SERVER ONLY, never NEXT_PUBLIC_
  SUPABASE_URL: z.url().optional(),
  SUPABASE_SERVICE_ROLE_KEY: z.string().optional(),
  SUPABASE_PHOTO_BUCKET: z.string().default("registration-photos"),
  // Force a storage driver. Leave unset in real deployments (Supabase is required in production).
  // "local" is only for running a production build on your own machine (e.g. e2e tests).
  STORAGE_DRIVER: z.enum(["supabase", "local"]).optional(),

  // Rate limiting (Phase 4/6)
  UPSTASH_REDIS_REST_URL: z.url().optional(),
  UPSTASH_REDIS_REST_TOKEN: z.string().optional(),

  // Email (Phase 9)
  RESEND_API_KEY: z.string().optional(),
  EMAIL_FROM: z.string().optional(),

  // Monitoring (Phase 10)
  SENTRY_DSN: z.string().optional(),
});

export type ServerEnv = z.infer<typeof serverSchema>;

let cached: ServerEnv | undefined;

/** Validated server env. Throws a readable error listing every missing/invalid variable. */
export function env(): ServerEnv {
  if (cached) return cached;
  const parsed = serverSchema.safeParse(process.env);
  if (!parsed.success) {
    const issues = parsed.error.issues
      .map((i) => `  - ${i.path.join(".")}: ${i.message}`)
      .join("\n");
    throw new Error(`Invalid environment variables:\n${issues}`);
  }
  cached = parsed.data;
  return cached;
}
