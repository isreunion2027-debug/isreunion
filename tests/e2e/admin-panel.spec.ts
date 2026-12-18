/**
 * Admin payment control in a real browser:
 * verify / reject payments, payment method + fee settings (public site updates), admin users,
 * audit log, and role limits (403) for a non-super admin.
 * Desktop project only. Own fake client IP so the login rate limit is not shared with other specs.
 */
import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";
import { createTestAdmin, deleteTestAdmins, loginAndEnrol, type TestAdmin } from "./admin-helpers";
import { cleanupByPhonePrefix, withDb } from "./db";

test.use({ extraHTTPHeaders: { "x-forwarded-for": "10.77.0.1" } });

const PREFIX = "019990004";
const SUPER = "e2e-super@reunion.test";
const LIMITED = "e2e-limited@reunion.test";
const CREATED = "e2e-created@reunion.test";
const TRX_OK = "E2EVERIFY" + Date.now().toString(36).toUpperCase();
const TRX_BAD = "E2EREJECT" + Date.now().toString(36).toUpperCase();

let superAdmin: TestAdmin;
let limited: TestAdmin;
let saved: { fee: number; bkash: Record<string, unknown> } | null = null;

async function insertPendingPayment(suffix: string, code: string, trx: string) {
  await withDb(async (c) => {
    const regId = randomUUID();
    await c.query(
      `insert into registrations (id, "registrationCode", name, batch, department, phone, "guestCount", "feePerPerson", "totalAmount", status, "updatedAt")
       values ($1, $2, 'E2E Member ' || $3, '2014-15', 'BBA', $4, 2, 1000, 2000, 'PENDING', now())`,
      [regId, code, suffix, PREFIX + suffix],
    );
    await c.query(
      `insert into payments (id, "registrationId", provider, amount, "transactionId", "senderNumber", status, "updatedAt")
       values ($1, $2, 'BKASH', 2000, $3, '01811111111', 'PENDING', now())`,
      [randomUUID(), regId, trx],
    );
  });
}

test.beforeAll(async () => {
  await cleanupByPhonePrefix(PREFIX);
  await deleteTestAdmins([CREATED]);
  saved = await withDb(async (c) => {
    const fee = (await c.query(`select "feePerPerson" from event_settings where id = 1`)).rows[0].feePerPerson as number;
    const bkash = (await c.query(`select * from payment_methods where provider = 'BKASH'`)).rows[0];
    return { fee, bkash };
  });
  superAdmin = await createTestAdmin(SUPER, "SUPER_ADMIN", "E2E Super");
  limited = await createTestAdmin(LIMITED, "ADMIN", "E2E Limited");
  await insertPendingPayment("01", "RU26-E2EVA1", TRX_OK);
  await insertPendingPayment("02", "RU26-E2ERJ2", TRX_BAD);
});

test.afterAll(async () => {
  await cleanupByPhonePrefix(PREFIX);
  await deleteTestAdmins([SUPER, LIMITED, CREATED]);
  if (saved) {
    const b = saved.bkash;
    await withDb(async (c) => {
      await c.query(`update event_settings set "feePerPerson" = $1 where id = 1`, [saved!.fee]);
      await c.query(
        `update payment_methods set label = $1, "accountNumber" = $2, "accountName" = $3, "accountType" = $4, instructions = $5, "isActive" = $6, "sortOrder" = $7 where provider = 'BKASH'`,
        [b.label, b.accountNumber, b.accountName, b.accountType, b.instructions, b.isActive, b.sortOrder],
      );
    });
  }
});

test("super admin verifies and rejects payments, changes settings, manages admins", async ({ page }, info) => {
  test.skip(info.project.name !== "desktop", "desktop only");
  test.setTimeout(120_000);
  page.on("dialog", (d) => d.accept()); // confirm() prompts

  await loginAndEnrol(page, superAdmin);
  await expect(page.getByRole("link", { name: /Waiting verification/ })).toBeVisible();

  // ── Verify ──
  await page.goto(`/admin/payments?status=PENDING&q=${TRX_OK}`);
  await page.getByRole("link", { name: "Review →" }).click();
  await expect(page.getByRole("heading", { name: `TrxID ${TRX_OK}` })).toBeVisible();
  await expect(page.getByAltText(/ছবি/)).toHaveCount(0); // no photo for this one
  await page.getByRole("button", { name: "Verify payment" }).click();
  await expect(page.getByRole("note", { name: "Decision" })).toContainText("Verified by E2E Super");
  await expect(page.getByRole("note", { name: "Decision" })).toContainText("CONFIRMED");
  await expect(page.getByRole("button", { name: "Verify payment" })).toHaveCount(0); // can't verify twice
  await expect(page.getByRole("button", { name: "Record refund" })).toBeVisible();

  // ── Reject ──
  await page.goto(`/admin/payments?status=PENDING&q=${TRX_BAD}`);
  await page.getByRole("link", { name: "Review →" }).click();
  await page.getByRole("button", { name: "Reject payment" }).click(); // empty reason → browser blocks
  await page.getByLabel(/কারণ/).fill("TrxID not in bKash statement");
  await page.getByRole("button", { name: "Reject payment" }).click();
  await expect(page.getByRole("note", { name: "Decision" })).toContainText("Rejected by E2E Super");

  const statuses = await withDb(async (c) => {
    const r = await c.query<{ code: string; reg: string; pay: string; reason: string | null }>(
      `select r."registrationCode" code, r.status reg, p.status pay, p."rejectionReason" reason
       from registrations r join payments p on p."registrationId" = r.id where r.phone like $1 order by code`,
      [PREFIX + "%"],
    );
    return r.rows;
  });
  expect(statuses).toEqual([
    { code: "RU26-E2ERJ2", reg: "PENDING", pay: "FAILED", reason: "TrxID not in bKash statement" },
    { code: "RU26-E2EVA1", reg: "CONFIRMED", pay: "PAID", reason: null },
  ]);

  // ── Registrations list / detail ──
  await page.goto("/admin/registrations?status=CONFIRMED&q=RU26-E2EVA1");
  await page.getByRole("link", { name: "RU26-E2EVA1" }).click();
  await expect(page.getByText(/আগে পেমেন্ট পেজ থেকে refund/)).toBeVisible(); // paid → can't just cancel

  // ── Payment method: placeholder number can't be activated; a real one can ──
  await page.goto("/admin/payment-methods");
  const bkash = page.getByRole("form", { name: "bKash settings" });
  await bkash.getByLabel("মোবাইল নম্বর").fill("NOT SET");
  await bkash.getByLabel(/Active/).check();
  await bkash.getByRole("button", { name: /Save bKash/ }).click();
  await expect(bkash.getByRole("alert")).toBeVisible();
  await bkash.getByLabel("মোবাইল নম্বর").fill("01712345678");
  await bkash.getByRole("button", { name: /Save bKash/ }).click();
  await expect(bkash.getByRole("status")).toContainText("সংরক্ষণ");

  // ── Fee: public register page shows the new fee immediately ──
  await page.goto("/admin/settings");
  await page.getByLabel(/জনপ্রতি ফি/).fill("1234");
  await page.getByRole("button", { name: "Save fee settings" }).click();
  await expect(page.getByRole("form", { name: "Fee and registration" }).getByRole("status")).toBeVisible();
  await page.goto("/register");
  await expect(page.getByText("৳ 1,234").first()).toBeVisible();
  // Put the fee back through the UI too, so the cached public pages are refreshed again
  await page.goto("/admin/settings");
  await page.getByLabel(/জনপ্রতি ফি/).fill(String(saved!.fee));
  await page.getByRole("button", { name: "Save fee settings" }).click();
  await expect(page.getByRole("form", { name: "Fee and registration" }).getByRole("status")).toBeVisible();

  // ── Admin users: create shows a one-time password ──
  await page.goto("/admin/users");
  const create = page.getByRole("form", { name: "Create admin" });
  await create.getByLabel("নাম").fill("E2E Created");
  await create.getByLabel("ইমেইল").fill(CREATED);
  await create.getByLabel("Role").selectOption("EVENT_MANAGER");
  await create.getByRole("button", { name: "Create admin" }).click();
  await expect(page.getByTestId("temp-password")).toHaveText(/^[A-Za-z0-9]{5}(-[A-Za-z0-9]{5}){3}$/);

  // ── Audit log has the important actions ──
  await page.goto("/admin/audit");
  for (const action of ["payment.verify", "payment.reject", "settings.payment_method.update", "settings.fee.update", "admin.create"]) {
    await expect(page.getByRole("cell", { name: action, exact: true }).first()).toBeVisible();
  }
});

test("a regular admin cannot reach super-admin pages", async ({ browser, request }, info) => {
  test.skip(info.project.name !== "desktop", "desktop only");
  test.setTimeout(60_000);

  // Private photo route: no session → 401
  const res = await request.get("/api/admin/registrations/anything/photo");
  expect(res.status()).toBe(401);

  const context = await browser.newContext({ extraHTTPHeaders: { "x-forwarded-for": "10.77.0.2" } });
  const page = await context.newPage();
  await loginAndEnrol(page, limited);

  const nav = page.getByRole("navigation", { name: "Admin" });
  await expect(nav.getByRole("link", { name: "Payments" })).toBeVisible();
  await expect(nav.getByRole("link", { name: "Admins" })).toHaveCount(0);
  await expect(nav.getByRole("link", { name: "Payment methods" })).toHaveCount(0);

  for (const path of ["/admin/users", "/admin/payment-methods", "/admin/settings"]) {
    await page.goto(path);
    await expect(page.getByRole("heading", { name: "এই পেজ দেখার অনুমতি আপনার নেই" })).toBeVisible();
  }
  // Allowed: payments queue
  await page.goto("/admin/payments");
  await expect(page.getByRole("heading", { name: "পেমেন্ট যাচাই" })).toBeVisible();
  await context.close();
});
