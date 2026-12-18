import "server-only";
import { logger } from "@/lib/logger";
import { AdminError } from "@/modules/admin/admin.errors";
import type { Permission } from "@/modules/authentication/permissions";
import { AuthorizationError, requirePermission, type CurrentAdmin } from "@/server/dal/auth.dal";

export type AdminActionResult<T = undefined> =
  | { ok: true; message?: string; data?: T }
  | { ok: false; error: string; fieldErrors?: Record<string, string> };

/**
 * Wraps every admin Server Action:
 * 1. permission check FIRST (Server Actions are public POST endpoints — the UI hiding a button protects nothing)
 * 2. expected errors (AdminError) → shown to the admin; anything else → logged, generic message.
 */
export async function guarded<T>(
  permission: Permission,
  fn: (admin: CurrentAdmin) => Promise<AdminActionResult<T>>,
): Promise<AdminActionResult<T>> {
  let admin: CurrentAdmin;
  try {
    admin = await requirePermission(permission);
  } catch (error) {
    if (error instanceof AuthorizationError) {
      return {
        ok: false,
        error: error.reason === "unauthenticated" ? "Session শেষ হয়েছে। আবার লগইন করুন।" : "এই কাজের অনুমতি আপনার নেই।",
      };
    }
    throw error;
  }
  try {
    return await fn(admin);
  } catch (error) {
    if (error instanceof AdminError) {
      return { ok: false, error: error.message, fieldErrors: error.field ? { [error.field]: error.message } : undefined };
    }
    logger.error("admin action failed", { permission, error: String(error) });
    return { ok: false, error: "কাজটি করা যায়নি। আবার চেষ্টা করুন।" };
  }
}
