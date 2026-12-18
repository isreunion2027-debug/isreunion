/**
 * Admin authentication in a real browser:
 * protected routes → login → forced 2FA enrolment → dashboard → logout → login with TOTP.
 * Uses its own throwaway admin (never the seeded super admin) and deletes it afterwards.
 * Desktop project only: the login rate limit (5 per 15 min per IP) is shared by both projects.
 */
import { randomBytes, randomUUID } from "node:crypto";
import { hash } from "@node-rs/argon2";
import { expect, test, type Page } from "@playwright/test";
import { withDb } from "./db";
import { totp } from "./totp";

const EMAIL = "e2e-admin@reunion.test";
const PASSWORD = randomBytes(18).toString("base64url");

async function deleteTestAdmin() {
  await withDb(async (c) => {
    const r = await c.query<{ id: string }>(`select id from users where email = $1`, [EMAIL]);
    const id = r.rows[0]?.id;
    if (!id) return;
    await c.query(`delete from audit_logs where "actorId" = $1`, [id]);
    await c.query(`delete from users where id = $1`, [id]); // cascades sessions, accounts, two_factors
  });
}

test.beforeAll(async () => {
  await deleteTestAdmin();
  const id = randomUUID();
  const passwordHash = await hash(PASSWORD, { memoryCost: 19456, timeCost: 2, parallelism: 1, algorithm: 2 });
  await withDb(async (c) => {
    await c.query(
      `insert into users (id, name, email, "emailVerified", role, "updatedAt") values ($1, 'E2E Admin', $2, true, 'ADMIN', now())`,
      [id, EMAIL],
    );
    await c.query(
      `insert into accounts (id, "accountId", "providerId", "userId", password, "updatedAt") values ($1, $2, 'credential', $2, $3, now())`,
      [randomUUID(), id, passwordHash],
    );
  });
});

test.afterAll(deleteTestAdmin);

async function signIn(page: Page, password = PASSWORD) {
  await page.goto("/admin-login");
  await page.getByLabel("Email").fill(EMAIL);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: /sign in/i }).click();
}

/** Wait for a fresh 30 s window if the current one is about to end, so the code doesn't expire mid-submit. */
async function freshCode(secret: string) {
  const left = 30_000 - (Date.now() % 30_000);
  if (left < 4_000) await new Promise((r) => setTimeout(r, left + 500));
  return totp(secret);
}

test("admin login with forced two-factor enrolment", async ({ page, context }, info) => {
  test.skip(info.project.name !== "desktop", "desktop only (shared login rate limit)");
  test.setTimeout(90_000);

  // 1. Protected routes need a session
  await page.goto("/admin");
  await expect(page).toHaveURL(/\/admin-login$/);
  await page.goto("/admin/security");
  await expect(page).toHaveURL(/\/admin-login$/);

  // 2. Wrong password → generic error (no hint whether the email exists)
  await signIn(page, PASSWORD + "x");
  await expect(page.getByRole("alert").filter({ hasText: /\S/ })).toContainText("ইমেইল বা পাসওয়ার্ড সঠিক নয়");

  // 3. Correct password, no 2FA yet → sent to the security page; the dashboard is locked
  await signIn(page);
  await expect(page).toHaveURL(/\/admin\/security$/);
  await page.goto("/admin");
  await expect(page).toHaveURL(/\/admin\/security$/);

  // Session cookie must be HttpOnly
  const cookies = await context.cookies();
  const session = cookies.find((c) => c.name.endsWith("reunion-admin.session_token"));
  expect(session?.httpOnly).toBe(true);
  expect(session?.sameSite).toBe("Lax");

  // 4. Enrol: password → QR + key + backup codes → confirm with a code
  await page.getByLabel("Current password").fill(PASSWORD);
  await page.getByRole("button", { name: /continue/i }).click();
  const secret = (await page.getByTestId("totp-secret").textContent())!.trim();
  expect(secret).toMatch(/^[A-Z2-7]+=*$/);
  await expect(page.getByTestId("backup-codes").locator("li")).toHaveCount(10);

  await page.getByLabel("6-digit code").fill("000000" === totp(secret) ? "111111" : "000000");
  await page.getByRole("button", { name: /enable two-factor/i }).click();
  await expect(page.getByRole("alert").filter({ hasText: /\S/ })).toContainText("কোডটি সঠিক নয়");

  await page.getByLabel("6-digit code").fill(await freshCode(secret));
  await page.getByRole("button", { name: /enable two-factor/i }).click();
  await expect(page).toHaveURL(/\/admin$/);
  await expect(page.getByRole("heading", { name: /স্বাগতম, E2E Admin/ })).toBeVisible();
  const nav = page.getByRole("navigation", { name: "Admin" });
  await expect(nav.getByRole("link", { name: "Payments" })).toBeVisible(); // ADMIN can verify payments
  await expect(nav.getByRole("link", { name: "Payment methods" })).toHaveCount(0); // ...but not change numbers

  // 5. Sign out → session gone
  await page.getByRole("button", { name: /sign out/i }).click();
  await expect(page).toHaveURL(/\/admin-login$/);
  await page.goto("/admin");
  await expect(page).toHaveURL(/\/admin-login$/);

  // 6. Sign in again: password alone is not enough any more
  await signIn(page);
  await expect(page.getByRole("heading", { name: "Two-factor code" })).toBeVisible();
  await page.goto("/admin");
  await expect(page).toHaveURL(/\/admin-login$/);

  await signIn(page);
  await page.getByLabel("6-digit code").fill(await freshCode(secret));
  await page.getByRole("button", { name: /verify/i }).click();
  await expect(page).toHaveURL(/\/admin$/);
  await expect(page.getByText("Admin · 2FA on")).toBeVisible();

  // 7. Audit trail recorded the important events
  const actions = await withDb(async (c) => {
    const r = await c.query<{ action: string }>(
      `select a.action from audit_logs a join users u on u.id = a."actorId" where u.email = $1`,
      [EMAIL],
    );
    return r.rows.map((x) => x.action);
  });
  expect(actions).toEqual(
    expect.arrayContaining(["auth.login.failed", "auth.2fa.enabled", "auth.logout", "auth.login.success"]),
  );
});
