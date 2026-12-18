import { connection } from "next/server";
import { db } from "@/lib/db";
import { logger } from "@/lib/logger";

/** Uptime check. Returns only up/down — no versions, hostnames or error details. */
export async function GET() {
  await connection(); // always run at request time, never prerendered
  try {
    await db().$queryRaw`SELECT 1`;
    return Response.json({ status: "ok" }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    logger.error("health check: database unreachable", { error: String(error) });
    return Response.json({ status: "error" }, { status: 503, headers: { "Cache-Control": "no-store" } });
  }
}
