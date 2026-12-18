import "server-only";
import { randomBytes, randomUUID } from "node:crypto";
import { db } from "@/lib/db";
import { hashPassword } from "@/modules/authentication/password";
import type { Role } from "@/modules/authentication/permissions";
import { AdminError } from "./admin.errors";

export async function listAdmins() {
  const users = await db().user.findMany({
    orderBy: [{ role: "asc" }, { createdAt: "asc" }],
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      banned: true,
      banReason: true,
      twoFactorEnabled: true,
      createdAt: true,
      sessions: { where: { expiresAt: { gt: new Date() } }, select: { id: true } },
    },
  });
  return users.map(({ sessions, ...u }) => ({ ...u, activeSessions: sessions.length }));
}

/** A readable one-time password: 20 chars from a 54-char alphabet (~115 bits). */
function temporaryPassword(): string {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789";
  const bytes = randomBytes(20);
  let out = "";
  for (const b of bytes) out += alphabet[b % alphabet.length];
  return out.replace(/(.{5})(?!$)/g, "$1-");
}

/**
 * Create an admin with a temporary password, shown ONCE to the Super Admin who hands it over privately.
 * The new admin must turn on 2FA at first login and should change the password on the Security page.
 */
export async function createAdmin(input: { name: string; email: string; role: Role }) {
  const exists = await db().user.findUnique({ where: { email: input.email }, select: { id: true } });
  if (exists) throw new AdminError("এই ইমেইলে আগেই একজন admin আছে।", "email");

  const password = temporaryPassword();
  const userId = randomUUID();
  const hash = await hashPassword(password);
  await db().$transaction([
    db().user.create({ data: { id: userId, name: input.name, email: input.email, role: input.role, emailVerified: true } }),
    db().account.create({ data: { id: randomUUID(), userId, accountId: userId, providerId: "credential", password: hash } }),
  ]);
  return { userId, temporaryPassword: password };
}

async function assertNotLastSuperAdmin(userId: string) {
  const user = await db().user.findUnique({ where: { id: userId }, select: { role: true, banned: true } });
  if (!user) throw new AdminError("Admin পাওয়া যায়নি।");
  if (user.role !== "SUPER_ADMIN" || user.banned) return user;
  const others = await db().user.count({ where: { role: "SUPER_ADMIN", banned: false, id: { not: userId } } });
  if (others === 0) throw new AdminError("শেষ সক্রিয় Super Admin-এর role বা access বদলানো যাবে না।");
  return user;
}

function notSelf(actorId: string, userId: string) {
  if (actorId === userId) throw new AdminError("নিজের account-এ এই কাজ করা যাবে না।");
}

export async function changeRole(actorId: string, userId: string, role: Role) {
  notSelf(actorId, userId);
  const user = await assertNotLastSuperAdmin(userId);
  if (user.role === role) return { from: role, to: role };
  await db().$transaction([
    db().user.update({ where: { id: userId }, data: { role } }),
    // New role takes effect on the next request anyway (role is read from the DB); sign out to be explicit
    db().session.deleteMany({ where: { userId } }),
  ]);
  return { from: user.role, to: role };
}

export async function disableAdmin(actorId: string, userId: string, reason: string) {
  notSelf(actorId, userId);
  await assertNotLastSuperAdmin(userId);
  await db().$transaction([
    db().user.update({ where: { id: userId }, data: { banned: true, banReason: reason, banExpires: null } }),
    db().session.deleteMany({ where: { userId } }),
  ]);
}

export async function enableAdmin(actorId: string, userId: string) {
  notSelf(actorId, userId);
  await db().user.update({ where: { id: userId }, data: { banned: false, banReason: null, banExpires: null } });
}

export async function revokeSessions(userId: string) {
  const r = await db().session.deleteMany({ where: { userId } });
  return r.count;
}

/** Lost phone: remove 2FA so the admin enrols again at next login. Signs them out everywhere. */
export async function resetTwoFactor(actorId: string, userId: string) {
  notSelf(actorId, userId);
  await db().$transaction([
    db().twoFactor.deleteMany({ where: { userId } }),
    db().user.update({ where: { id: userId }, data: { twoFactorEnabled: false } }),
    db().session.deleteMany({ where: { userId } }),
  ]);
}

export async function listAuditLog(opts: { q: string; page: number }) {
  const PAGE = 50;
  const where = opts.q ? { action: { startsWith: opts.q } } : {};
  const [total, rows] = await Promise.all([
    db().auditLog.count({ where }),
    db().auditLog.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (opts.page - 1) * PAGE,
      take: PAGE,
      select: {
        id: true,
        action: true,
        targetType: true,
        targetId: true,
        metadata: true,
        ipAddress: true,
        createdAt: true,
        actor: { select: { name: true, email: true } },
      },
    }),
  ]);
  return { total, rows, pages: Math.max(1, Math.ceil(total / PAGE)) };
}
