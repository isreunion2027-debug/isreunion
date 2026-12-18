import "server-only";
import { db } from "@/lib/db";
import { logger } from "@/lib/logger";
import { getClientIp } from "@/lib/security";
import type { Prisma } from "@/generated/prisma/client";

/**
 * Append-only audit trail of admin actions and authentication events.
 * Never store passwords, codes or full personal data in `metadata`.
 * A failure to write the audit log is logged but does not break the user's action.
 */
export async function audit(entry: {
  actorId?: string | null;
  action: string;
  targetType?: string;
  targetId?: string;
  metadata?: Prisma.InputJsonValue;
}): Promise<void> {
  try {
    await db().auditLog.create({
      data: {
        actorId: entry.actorId ?? null,
        action: entry.action,
        targetType: entry.targetType,
        targetId: entry.targetId,
        metadata: entry.metadata,
        ipAddress: await getClientIp(),
      },
    });
  } catch (error) {
    logger.error("audit log write failed", { action: entry.action, error: String(error) });
  }
}
