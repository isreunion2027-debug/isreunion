import "server-only";
import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { nextCookies } from "better-auth/next-js";
import { twoFactor } from "better-auth/plugins/two-factor";
import { db } from "@/lib/db";
import { env } from "@/lib/env";
import { hashPassword, verifyPassword } from "./password";
import { PASSWORD_MAX_LENGTH, PASSWORD_MIN_LENGTH } from "./permissions";

/**
 * Better-Auth — ADMIN authentication only. Members never have accounts.
 *
 * - Email + password (Argon2id), public sign-up DISABLED: admins are created by a Super Admin or the seed script.
 * - Sessions are stored in the database (no cookie cache) → revoking a session takes effect immediately.
 * - TOTP two-factor authentication (required for every admin by the admin area, see auth.dal.ts).
 * - Disabled (banned) admins cannot start a session.
 * - The HTTP handler is NOT mounted: every auth call goes through our own Server Actions,
 *   which add rate limiting, validation and audit logging.
 */
function createAuth() {
  const { BETTER_AUTH_SECRET, NEXT_PUBLIC_APP_URL, NODE_ENV } = env();
  if (!BETTER_AUTH_SECRET) throw new Error("BETTER_AUTH_SECRET is not set");

  return betterAuth({
    appName: "Reunion 2026 Admin",
    baseURL: NEXT_PUBLIC_APP_URL,
    secret: BETTER_AUTH_SECRET,
    trustedOrigins: [NEXT_PUBLIC_APP_URL],
    database: prismaAdapter(db(), { provider: "postgresql" }),

    emailAndPassword: {
      enabled: true,
      disableSignUp: true,
      minPasswordLength: PASSWORD_MIN_LENGTH,
      maxPasswordLength: PASSWORD_MAX_LENGTH,
      revokeSessionsOnPasswordReset: true,
      password: {
        hash: hashPassword,
        verify: ({ hash, password }) => verifyPassword(hash, password),
      },
    },

    session: {
      expiresIn: 60 * 60 * 8, // 8 hours
      updateAge: 60 * 60, // refresh expiry at most once an hour while active
      freshAge: 60 * 15, // sensitive actions need a login within 15 minutes
      cookieCache: { enabled: false }, // always check the database → instant revocation
    },

    advanced: {
      useSecureCookies: NODE_ENV === "production",
      cookiePrefix: "reunion-admin",
      // Vercel overwrites both headers with the real client IP (clients can't spoof them there)
      ipAddress: { ipAddressHeaders: ["x-real-ip", "x-forwarded-for"] },
    },

    databaseHooks: {
      session: {
        create: {
          // A disabled admin can never get a session, even with the right password + 2FA
          before: async (session) => {
            const user = await db().user.findUnique({
              where: { id: session.userId },
              select: { banned: true, banExpires: true },
            });
            if (!user) return false;
            const stillBanned = user.banned && (!user.banExpires || user.banExpires > new Date());
            return stillBanned ? false : undefined;
          },
        },
      },
    },

    plugins: [
      twoFactor({
        issuer: "Reunion 2026 Admin",
        accountLockout: { enabled: true, maxFailedAttempts: 5, durationSeconds: 15 * 60 },
      }),
      nextCookies(), // must be last: lets Server Actions set the auth cookies
    ],
  });
}

type Auth = ReturnType<typeof createAuth>;
const globalForAuth = globalThis as unknown as { auth?: Auth };

/** Lazily created so `next build` does not need secrets or a database. */
export function auth(): Auth {
  if (!globalForAuth.auth) globalForAuth.auth = createAuth();
  return globalForAuth.auth;
}
