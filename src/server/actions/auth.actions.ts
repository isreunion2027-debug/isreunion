"use server";

import { createHash } from "node:crypto";
import { isAPIError } from "better-auth/api";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import QRCode from "qrcode";
import { z } from "zod";
import { db } from "@/lib/db";
import { logger } from "@/lib/logger";
import { rateLimit } from "@/lib/rate-limit";
import { getClientIp } from "@/lib/security";
import { auth } from "@/modules/authentication/auth.config";
import { PASSWORD_MAX_LENGTH, PASSWORD_MIN_LENGTH } from "@/modules/authentication/permissions";
import { getCurrentAdmin } from "@/server/dal/auth.dal";
import { audit } from "@/server/services/audit.service";

export type LoginResult =
  | { ok: true; next: "/admin" | "/admin/security" }
  | { ok: true; twoFactor: true }
  | { ok: false; error: string };

export type TwoFactorSetupResult =
  | { ok: true; qrDataUrl: string; manualKey: string; backupCodes: string[] }
  | { ok: false; error: string };

export type SimpleResult = { ok: true } | { ok: false; error: string };

const INVALID_LOGIN = "ইমেইল বা পাসওয়ার্ড সঠিক নয়।";
const TOO_MANY = "অনেকবার ভুল চেষ্টা হয়েছে। ১৫ মিনিট পর আবার চেষ্টা করুন।";

const loginSchema = z.object({
  email: z.string().trim().toLowerCase().pipe(z.email()),
  password: z.string().min(1).max(PASSWORD_MAX_LENGTH),
});
const codeSchema = z.string().trim().regex(/^\d{6}$/, "৬ সংখ্যার কোড দিন");
const backupCodeSchema = z.string().trim().min(6).max(64);

const str = (fd: FormData, k: string) => {
  const v = fd.get(k);
  return typeof v === "string" ? v : "";
};
/** Rate-limit key for an email without keeping the address itself in Redis. */
const emailKey = (email: string) => createHash("sha256").update(email).digest("hex").slice(0, 32);

/** Step 1: email + password. */
export async function loginAction(formData: FormData): Promise<LoginResult> {
  const ip = await getClientIp();
  const parsed = loginSchema.safeParse({ email: str(formData, "email"), password: str(formData, "password") });
  if (!parsed.success) return { ok: false, error: INVALID_LOGIN };
  const { email, password } = parsed.data;

  const [byIp, byEmail] = await Promise.all([
    rateLimit("adminLogin", ip),
    rateLimit("adminLogin", `email:${emailKey(email)}`),
  ]);
  if (!byIp.success || !byEmail.success) {
    await audit({ action: "auth.login.rate_limited", metadata: { emailKey: emailKey(email) } });
    return { ok: false, error: TOO_MANY };
  }

  try {
    const result = await auth().api.signInEmail({
      body: { email, password, rememberMe: false },
      headers: await headers(),
    });
    const user = await db().user.findUnique({ where: { email }, select: { id: true, twoFactorEnabled: true } });

    if ("twoFactorRedirect" in result && result.twoFactorRedirect) {
      await audit({ actorId: user?.id, action: "auth.login.password_ok" });
      return { ok: true, twoFactor: true };
    }
    await audit({ actorId: user?.id, action: "auth.login.success", metadata: { twoFactor: false } });
    // Not enrolled in 2FA yet → the admin area forces enrolment first
    return { ok: true, next: user?.twoFactorEnabled ? "/admin" : "/admin/security" };
  } catch (error) {
    if (isAPIError(error)) {
      const user = await db().user.findUnique({ where: { email }, select: { id: true } });
      await audit({ actorId: user?.id ?? null, action: "auth.login.failed", metadata: { emailKey: emailKey(email) } });
      return { ok: false, error: INVALID_LOGIN };
    }
    logger.error("admin login failed", { error: String(error) });
    return { ok: false, error: "লগইন করা যায়নি। একটু পরে আবার চেষ্টা করুন।" };
  }
}

/** Step 2: TOTP code from the authenticator app (uses the short-lived two-factor cookie from step 1). */
export async function verifyTotpAction(formData: FormData): Promise<SimpleResult> {
  const limited = await rateLimit("adminTotp", await getClientIp());
  if (!limited.success) return { ok: false, error: TOO_MANY };
  const code = codeSchema.safeParse(str(formData, "code"));
  if (!code.success) return { ok: false, error: "৬ সংখ্যার কোড দিন" };

  try {
    const res = await auth().api.verifyTOTP({ body: { code: code.data, trustDevice: false }, headers: await headers() });
    await audit({ actorId: res.user.id, action: "auth.login.success", metadata: { twoFactor: "totp" } });
    return { ok: true };
  } catch (error) {
    if (isAPIError(error)) {
      await audit({ action: "auth.2fa.failed" });
      return { ok: false, error: "কোডটি সঠিক নয় বা মেয়াদ শেষ। আবার লগইন করে চেষ্টা করুন।" };
    }
    logger.error("totp verification failed", { error: String(error) });
    return { ok: false, error: "যাচাই করা যায়নি। আবার চেষ্টা করুন।" };
  }
}

/** Step 2 (fallback): one-time backup code. */
export async function verifyBackupCodeAction(formData: FormData): Promise<SimpleResult> {
  const limited = await rateLimit("adminTotp", await getClientIp());
  if (!limited.success) return { ok: false, error: TOO_MANY };
  const code = backupCodeSchema.safeParse(str(formData, "code"));
  if (!code.success) return { ok: false, error: "Backup code দিন" };

  try {
    const res = await auth().api.verifyBackupCode({ body: { code: code.data, trustDevice: false }, headers: await headers() });
    await audit({ actorId: res.user.id, action: "auth.login.success", metadata: { twoFactor: "backup_code" } });
    return { ok: true };
  } catch (error) {
    if (isAPIError(error)) {
      await audit({ action: "auth.2fa.failed", metadata: { method: "backup_code" } });
      return { ok: false, error: "Backup code সঠিক নয়।" };
    }
    logger.error("backup code verification failed", { error: String(error) });
    return { ok: false, error: "যাচাই করা যায়নি। আবার চেষ্টা করুন।" };
  }
}

export async function logoutAction(): Promise<void> {
  const admin = await getCurrentAdmin();
  try {
    await auth().api.signOut({ headers: await headers() });
  } finally {
    if (admin) await audit({ actorId: admin.id, action: "auth.logout" });
  }
  redirect("/admin-login");
}

/** Change own password (e.g. replace the temporary one). Signs out every other session. */
export async function changePasswordAction(formData: FormData): Promise<SimpleResult> {
  const admin = await getCurrentAdmin();
  if (!admin) return { ok: false, error: "আবার লগইন করুন।" };
  const limited = await rateLimit("adminLogin", `pw:${admin.id}`);
  if (!limited.success) return { ok: false, error: TOO_MANY };

  const currentPassword = str(formData, "currentPassword");
  const newPassword = str(formData, "newPassword");
  if (newPassword !== str(formData, "confirmPassword")) return { ok: false, error: "নতুন পাসওয়ার্ড দুটো মেলেনি।" };
  if (newPassword.length < PASSWORD_MIN_LENGTH || newPassword.length > PASSWORD_MAX_LENGTH) {
    return { ok: false, error: `নতুন পাসওয়ার্ড কমপক্ষে ${PASSWORD_MIN_LENGTH} অক্ষরের হতে হবে।` };
  }
  if (newPassword === currentPassword) return { ok: false, error: "নতুন পাসওয়ার্ড আগেরটা থেকে আলাদা হতে হবে।" };

  try {
    await auth().api.changePassword({
      body: { currentPassword, newPassword, revokeOtherSessions: true },
      headers: await headers(),
    });
    await audit({ actorId: admin.id, action: "auth.password.change" });
    return { ok: true };
  } catch (error) {
    if (isAPIError(error)) return { ok: false, error: "বর্তমান পাসওয়ার্ড সঠিক নয়।" };
    logger.error("password change failed", { error: String(error) });
    return { ok: false, error: "পাসওয়ার্ড বদলানো যায়নি। আবার চেষ্টা করুন।" };
  }
}

/** 2FA enrolment, step 1: confirm the password, get the QR code and backup codes. */
export async function startTwoFactorSetupAction(formData: FormData): Promise<TwoFactorSetupResult> {
  const admin = await getCurrentAdmin();
  if (!admin) return { ok: false, error: "আবার লগইন করুন।" };
  if (admin.twoFactorEnabled) return { ok: false, error: "Two-factor আগেই চালু আছে।" };

  const limited = await rateLimit("adminTotp", `setup:${admin.id}`);
  if (!limited.success) return { ok: false, error: TOO_MANY };

  const password = str(formData, "password");
  if (!password || password.length > PASSWORD_MAX_LENGTH) return { ok: false, error: "পাসওয়ার্ড দিন।" };

  try {
    const res = await auth().api.enableTwoFactor({ body: { password, method: "totp" }, headers: await headers() });
    if (res.method !== "totp") throw new Error("unexpected 2FA method");
    const svg = await QRCode.toString(res.totpURI, { type: "svg", margin: 1, width: 220 });
    const manualKey = new URL(res.totpURI).searchParams.get("secret") ?? "";
    await audit({ actorId: admin.id, action: "auth.2fa.setup_started" });
    return {
      ok: true,
      qrDataUrl: `data:image/svg+xml;base64,${Buffer.from(svg).toString("base64")}`,
      manualKey,
      backupCodes: res.backupCodes,
    };
  } catch (error) {
    if (isAPIError(error)) return { ok: false, error: "পাসওয়ার্ড সঠিক নয়।" };
    logger.error("2fa setup failed", { error: String(error) });
    return { ok: false, error: "Two-factor চালু করা যায়নি। আবার চেষ্টা করুন।" };
  }
}

/** 2FA enrolment, step 2: prove the authenticator app works. Turns 2FA on. */
export async function confirmTwoFactorSetupAction(formData: FormData): Promise<SimpleResult> {
  const admin = await getCurrentAdmin();
  if (!admin) return { ok: false, error: "আবার লগইন করুন।" };
  const limited = await rateLimit("adminTotp", `setup:${admin.id}`);
  if (!limited.success) return { ok: false, error: TOO_MANY };
  const code = codeSchema.safeParse(str(formData, "code"));
  if (!code.success) return { ok: false, error: "৬ সংখ্যার কোড দিন" };

  try {
    await auth().api.verifyTOTP({ body: { code: code.data }, headers: await headers() });
    await audit({ actorId: admin.id, action: "auth.2fa.enabled" });
    return { ok: true };
  } catch (error) {
    if (isAPIError(error)) return { ok: false, error: "কোডটি সঠিক নয়। অ্যাপে দেখানো বর্তমান কোড দিন।" };
    logger.error("2fa confirm failed", { error: String(error) });
    return { ok: false, error: "যাচাই করা যায়নি। আবার চেষ্টা করুন।" };
  }
}
