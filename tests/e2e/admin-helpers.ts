/** Shared e2e helpers: throwaway admins created straight in the LOCAL database, and the 2FA enrolment flow. */
import { randomBytes, randomUUID } from "node:crypto";
import { hash } from "@node-rs/argon2";
import { expect, type Page } from "@playwright/test";
import { withDb } from "./db";
import { totp } from "./totp";

export type TestAdmin = { email: string; password: string; id: string };

export async function createTestAdmin(email: string, role: string, name = "E2E Admin"): Promise<TestAdmin> {
  await deleteTestAdmins([email]);
  const id = randomUUID();
  const password = randomBytes(18).toString("base64url");
  const passwordHash = await hash(password, { memoryCost: 19456, timeCost: 2, parallelism: 1, algorithm: 2 });
  await withDb(async (c) => {
    await c.query(
      `insert into users (id, name, email, "emailVerified", role, "updatedAt") values ($1, $2, $3, true, $4, now())`,
      [id, name, email, role],
    );
    await c.query(
      `insert into accounts (id, "accountId", "providerId", "userId", password, "updatedAt") values ($1, $2, 'credential', $2, $3, now())`,
      [randomUUID(), id, passwordHash],
    );
  });
  return { email, password, id };
}

export async function deleteTestAdmins(emails: string[]) {
  await withDb(async (c) => {
    const r = await c.query<{ id: string }>(`select id from users where email = any($1)`, [emails]);
    const ids = r.rows.map((x) => x.id);
    if (!ids.length) return;
    await c.query(`delete from refunds where "refundedById" = any($1)`, [ids]);
    await c.query(`update payments set "verifiedById" = null where "verifiedById" = any($1)`, [ids]);
    await c.query(`delete from audit_logs where "actorId" = any($1)`, [ids]);
    await c.query(`delete from users where id = any($1)`, [ids]);
  });
}

/** Wait for a fresh 30 s window if the current one is about to end, so the code doesn't expire mid-submit. */
export async function freshCode(secret: string) {
  const left = 30_000 - (Date.now() % 30_000);
  if (left < 4_000) await new Promise((r) => setTimeout(r, left + 500));
  return totp(secret);
}

/** First login of a new admin: password → forced 2FA enrolment → dashboard. Returns the TOTP secret. */
export async function loginAndEnrol(page: Page, admin: TestAdmin): Promise<string> {
  await page.goto("/admin-login");
  await page.getByLabel("Email").fill(admin.email);
  await page.getByLabel("Password").fill(admin.password);
  await page.getByRole("button", { name: /sign in/i }).click();
  await expect(page).toHaveURL(/\/admin\/security$/);
  await page.getByLabel("Current password").fill(admin.password);
  await page.getByRole("button", { name: /continue/i }).click();
  const secret = (await page.getByTestId("totp-secret").textContent())!.trim();
  await page.getByLabel("6-digit code").fill(await freshCode(secret));
  await page.getByRole("button", { name: /enable two-factor/i }).click();
  await expect(page).toHaveURL(/\/admin$/);
  return secret;
}
