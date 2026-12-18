/**
 * Create the FIRST super admin (there is no public sign-up).
 * Run: npm run db:seed-admin
 *
 * Reads SEED_ADMIN_EMAIL, SEED_ADMIN_NAME, SEED_ADMIN_PASSWORD from the environment (.env locally).
 * - Never put these in NEXT_PUBLIC_ variables and never commit them.
 * - Production: run once from your own machine against the production DIRECT_URL, then delete
 *   SEED_ADMIN_PASSWORD from .env. The admin must turn on 2FA at first login.
 * - If the email already exists nothing is changed (re-running is safe and never resets a password).
 */
import "dotenv/config";
import { randomUUID } from "node:crypto";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";
import { hashPassword } from "../src/modules/authentication/password";
import { PASSWORD_MAX_LENGTH, PASSWORD_MIN_LENGTH } from "../src/modules/authentication/permissions";

const connectionString = process.env.DIRECT_URL ?? process.env.DATABASE_URL;
if (!connectionString) throw new Error("DIRECT_URL or DATABASE_URL must be set");

const email = process.env.SEED_ADMIN_EMAIL?.trim().toLowerCase();
const name = process.env.SEED_ADMIN_NAME?.trim() || "Super Admin";
const password = process.env.SEED_ADMIN_PASSWORD ?? "";

if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error("SEED_ADMIN_EMAIL must be a valid email");
if (password.length < PASSWORD_MIN_LENGTH || password.length > PASSWORD_MAX_LENGTH) {
  throw new Error(`SEED_ADMIN_PASSWORD must be ${PASSWORD_MIN_LENGTH}-${PASSWORD_MAX_LENGTH} characters`);
}

const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString }) });

async function main() {
  const existing = await prisma.user.findUnique({ where: { email: email! }, select: { id: true } });
  if (existing) {
    console.log("Admin already exists — nothing changed.");
    return;
  }

  const userId = randomUUID();
  const hash = await hashPassword(password);
  await prisma.$transaction([
    prisma.user.create({
      data: { id: userId, email: email!, name, role: "SUPER_ADMIN", emailVerified: true },
    }),
    prisma.account.create({
      data: { id: randomUUID(), userId, accountId: userId, providerId: "credential", password: hash },
    }),
    prisma.auditLog.create({
      data: { actorId: null, action: "admin.seeded", targetType: "user", targetId: userId },
    }),
  ]);
  console.log("Super admin created. Sign in at /admin-login and turn on two-factor.");
}

main()
  .catch((error) => {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
