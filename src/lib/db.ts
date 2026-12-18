import "server-only";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@/generated/prisma/client";
import { env } from "@/lib/env";

/**
 * Prisma client singleton.
 * - Uses the pooled Supabase connection (Supavisor, port 6543) — required for Vercel serverless.
 * - Reused across hot reloads in development so we don't exhaust connections.
 * - Created lazily so `next build` does not need a database connection.
 *
 * Only DAL / repository files under src/server and src/modules may import this.
 */
const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

function createClient(): PrismaClient {
  const { DATABASE_URL, NODE_ENV } = env();
  const adapter = new PrismaPg({ connectionString: DATABASE_URL, max: NODE_ENV === "production" ? 5 : 10 });
  return new PrismaClient({
    adapter,
    log: NODE_ENV === "development" ? ["warn", "error"] : ["error"],
  });
}

export function db(): PrismaClient {
  if (!globalForPrisma.prisma) {
    globalForPrisma.prisma = createClient();
  }
  return globalForPrisma.prisma;
}
