"use server";

import { refresh } from "next/cache";
import {
  changeRole,
  createAdmin,
  disableAdmin,
  enableAdmin,
  resetTwoFactor,
  revokeSessions,
} from "@/modules/admin/admin-users.service";
import {
  changeRoleSchema,
  createAdminSchema,
  disableUserSchema,
  fieldErrors,
  formToObject,
  userIdSchema,
} from "@/modules/admin/admin.validation";
import { audit } from "@/server/services/audit.service";
import { guarded, type AdminActionResult } from "./guard";

const BAD = { ok: false as const, error: "অবৈধ অনুরোধ।" };

export async function createAdminAction(formData: FormData): Promise<AdminActionResult<{ temporaryPassword: string }>> {
  return guarded("users.manage", async (admin) => {
    const parsed = createAdminSchema.safeParse(formToObject(formData));
    if (!parsed.success) return { ok: false, error: "ফর্মটি ঠিক করুন।", fieldErrors: fieldErrors(parsed.error) };

    const r = await createAdmin(parsed.data);
    await audit({ actorId: admin.id, action: "admin.create", targetType: "user", targetId: r.userId, metadata: { role: parsed.data.role } });
    refresh();
    return { ok: true, message: "Admin তৈরি হয়েছে।", data: { temporaryPassword: r.temporaryPassword } };
  });
}

export async function changeRoleAction(formData: FormData): Promise<AdminActionResult> {
  return guarded("users.manage", async (admin) => {
    const parsed = changeRoleSchema.safeParse(formToObject(formData));
    if (!parsed.success) return BAD;
    const r = await changeRole(admin.id, parsed.data.userId, parsed.data.role);
    await audit({ actorId: admin.id, action: "admin.role.change", targetType: "user", targetId: parsed.data.userId, metadata: r });
    refresh();
    return { ok: true, message: "Role পরিবর্তন হয়েছে।" };
  });
}

export async function disableAdminAction(formData: FormData): Promise<AdminActionResult> {
  return guarded("users.manage", async (admin) => {
    const parsed = disableUserSchema.safeParse(formToObject(formData));
    if (!parsed.success) return { ok: false, error: "কারণ লিখুন।", fieldErrors: fieldErrors(parsed.error) };
    await disableAdmin(admin.id, parsed.data.userId, parsed.data.reason);
    await audit({ actorId: admin.id, action: "admin.disable", targetType: "user", targetId: parsed.data.userId, metadata: { reason: parsed.data.reason } });
    refresh();
    return { ok: true, message: "Admin নিষ্ক্রিয় করা হয়েছে এবং সব session বন্ধ।" };
  });
}

export async function enableAdminAction(formData: FormData): Promise<AdminActionResult> {
  return guarded("users.manage", async (admin) => {
    const parsed = userIdSchema.safeParse(formToObject(formData));
    if (!parsed.success) return BAD;
    await enableAdmin(admin.id, parsed.data.userId);
    await audit({ actorId: admin.id, action: "admin.enable", targetType: "user", targetId: parsed.data.userId });
    refresh();
    return { ok: true, message: "Admin আবার সক্রিয়।" };
  });
}

export async function revokeSessionsAction(formData: FormData): Promise<AdminActionResult> {
  return guarded("users.manage", async (admin) => {
    const parsed = userIdSchema.safeParse(formToObject(formData));
    if (!parsed.success) return BAD;
    const count = await revokeSessions(parsed.data.userId);
    await audit({ actorId: admin.id, action: "admin.sessions.revoke", targetType: "user", targetId: parsed.data.userId, metadata: { count } });
    refresh();
    return { ok: true, message: `${count}টি session বন্ধ করা হয়েছে।` };
  });
}

export async function resetTwoFactorAction(formData: FormData): Promise<AdminActionResult> {
  return guarded("users.manage", async (admin) => {
    const parsed = userIdSchema.safeParse(formToObject(formData));
    if (!parsed.success) return BAD;
    await resetTwoFactor(admin.id, parsed.data.userId);
    await audit({ actorId: admin.id, action: "admin.2fa.reset", targetType: "user", targetId: parsed.data.userId });
    refresh();
    return { ok: true, message: "Two-factor reset হয়েছে। পরের লগইনে আবার চালু করতে হবে।" };
  });
}
