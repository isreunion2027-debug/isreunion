import "server-only";
import { headers } from "next/headers";
import { forbidden, redirect, unauthorized } from "next/navigation";
import { cache } from "react";
import { db } from "@/lib/db";
import { auth } from "@/modules/authentication/auth.config";
import { can, isRole, type Permission, type Role } from "@/modules/authentication/permissions";

/** The signed-in admin, as the rest of the app sees it (DTO — no hashes, no tokens). */
export type CurrentAdmin = {
  id: string;
  name: string;
  email: string;
  role: Role;
  twoFactorEnabled: boolean;
  sessionId: string;
};

/**
 * Read and validate the session ONCE per request (React `cache`).
 * Returns null when there is no valid session, the user is disabled, or the role is unknown.
 * Everything is re-checked against the database — nothing is trusted from the cookie alone.
 */
export const getCurrentAdmin = cache(async (): Promise<CurrentAdmin | null> => {
  const session = await auth().api.getSession({ headers: await headers() });
  if (!session) return null;

  const user = await db().user.findUnique({
    where: { id: session.user.id },
    select: { id: true, name: true, email: true, role: true, banned: true, banExpires: true, twoFactorEnabled: true },
  });
  if (!user || !isRole(user.role)) return null;
  if (user.banned && (!user.banExpires || user.banExpires > new Date())) return null;

  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    twoFactorEnabled: user.twoFactorEnabled,
    sessionId: session.session.id,
  };
});

/**
 * For admin PAGES: signed in AND two-factor enabled, otherwise redirect.
 * Use inside a component that is wrapped in <Suspense> (it reads cookies).
 */
export async function requireAdminPage(): Promise<CurrentAdmin> {
  const admin = await getCurrentAdmin();
  if (!admin) redirect("/admin-login");
  if (!admin.twoFactorEnabled) redirect("/admin/security");
  return admin;
}

/** For admin PAGES that need a specific permission. Shows the 403 page otherwise. */
export async function requirePagePermission(permission: Permission): Promise<CurrentAdmin> {
  const admin = await requireAdminPage();
  if (!can(admin.role, permission)) forbidden();
  return admin;
}

export class AuthorizationError extends Error {
  constructor(public readonly reason: "unauthenticated" | "forbidden") {
    super(reason === "unauthenticated" ? "Not signed in" : "Not allowed");
  }
}

/**
 * For Server Actions and Route Handlers: they can be called directly with a POST,
 * so every one of them must call this first. Throws instead of redirecting.
 */
export async function requirePermission(permission: Permission): Promise<CurrentAdmin> {
  const admin = await getCurrentAdmin();
  if (!admin || !admin.twoFactorEnabled) throw new AuthorizationError("unauthenticated");
  if (!can(admin.role, permission)) throw new AuthorizationError("forbidden");
  return admin;
}

/** Route Handler helper: 401 / 403 responses via Next's built-ins. */
export async function requireApiPermission(permission: Permission): Promise<CurrentAdmin> {
  const admin = await getCurrentAdmin();
  if (!admin || !admin.twoFactorEnabled) unauthorized();
  if (!can(admin.role, permission)) forbidden();
  return admin;
}
