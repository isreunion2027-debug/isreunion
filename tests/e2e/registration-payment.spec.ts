/**
 * Full member journey in a real browser: register (with a photo) → pay → status.
 * Activates the bKash method with a dummy number for the test and restores it afterwards.
 */
import { rm } from "node:fs/promises";
import path from "node:path";
import { expect, test } from "@playwright/test";
import sharp from "sharp";
import { cleanupByPhonePrefix, withDb } from "./db";

const PREFIX = "019990002"; // + 2 digits

let savedBkash: { isActive: boolean; accountNumber: string; accountName: string | null } | null = null;

test.beforeAll(async () => {
  await cleanupByPhonePrefix(PREFIX);
  await withDb(async (c) => {
    const r = await c.query(`select "isActive", "accountNumber", "accountName" from payment_methods where provider = 'BKASH'`);
    savedBkash = r.rows[0] ?? null;
    await c.query(
      `update payment_methods set "isActive" = true, "accountNumber" = '01700000000', "accountName" = 'Reunion Committee' where provider = 'BKASH'`,
    );
    await c.query(`update event_settings set "registrationOpen" = true, "maxGuests" = 4 where id = 1`);
  });
});

test.afterAll(async () => {
  const photos = await cleanupByPhonePrefix(PREFIX);
  for (const key of photos) await rm(path.join(process.cwd(), ".data", "uploads", key), { force: true });
  if (savedBkash) {
    await withDb((c) =>
      c.query(`update payment_methods set "isActive" = $1, "accountNumber" = $2, "accountName" = $3 where provider = 'BKASH'`,
        [savedBkash!.isActive, savedBkash!.accountNumber, savedBkash!.accountName],
      ),
    );
  }
});

test("register with photo, pay with bKash, then check status", async ({ page }, info) => {
  const phone = PREFIX + (info.project.name === "mobile" ? "02" : "01");
  const trx = `E2E${info.project.name === "mobile" ? "M" : "D"}${Date.now().toString(36).toUpperCase()}`;

  // ── Register ───────────────────────────────────────────
  await page.goto("/register");
  await page.getByLabel("Full Name").fill("E2E Browser Member");
  await page.getByLabel("Batch / Session").fill("2012-13");
  await page.getByLabel("Department").fill("Physics");
  await page.getByLabel("Mobile Number").fill(phone);
  await page.getByLabel("Number of People").selectOption("3");
  await expect(page.getByText("৳ 3,000")).toBeVisible(); // live total

  const jpeg = await sharp({ create: { width: 2400, height: 1800, channels: 3, background: "#203b62" } })
    .jpeg({ quality: 95 })
    .toBuffer();
  await page.getByLabel("Upload Your Photo").setInputFiles({ name: "me.jpg", mimeType: "image/jpeg", buffer: jpeg });
  await expect(page.getByAltText("Selected photo preview")).toBeVisible();

  await page.getByRole("button", { name: /Submit Registration/ }).click();
  await expect(page.getByRole("heading", { name: "রেজিস্ট্রেশন জমা হয়েছে!" })).toBeVisible({ timeout: 15_000 });
  const code = (await page.locator(".font-mono").first().textContent())!.trim();
  expect(code).toMatch(/^RU26-[A-Z0-9]{6}$/);

  // Photo was stored as WebP on the server, not in a public folder
  const photoPath = await withDb(async (c) => {
    const r = await c.query(`select "photoPath", "totalAmount", status from registrations where "registrationCode" = $1`, [code]);
    expect(r.rows[0].totalAmount).toBe(3000);
    expect(r.rows[0].status).toBe("PENDING");
    return r.rows[0].photoPath as string;
  });
  expect(photoPath).toMatch(/\.webp$/);
  expect((await page.request.get(`/${photoPath}`)).status()).toBe(404);

  // ── Pay (code + phone are prefilled from this tab) ─────
  await page.getByRole("link", { name: /Pay now/ }).click();
  await expect(page).toHaveURL(new RegExp(`/payment\\?code=${code}`));
  await expect(page.getByLabel("Registration Code")).toHaveValue(code);
  await expect(page.getByLabel("Mobile Number")).toHaveValue(phone);
  await page.getByRole("button", { name: /Find registration/ }).click();

  await expect(page.getByText("01700000000")).toBeVisible();
  await page.getByLabel("Transaction ID").fill(trx.toLowerCase());
  await page.getByLabel("Sender mobile number").fill("01811111111");
  await page.getByRole("button", { name: /Submit Payment Details/ }).click();
  await expect(page.getByText("পেমেন্টের তথ্য জমা হয়েছে।", { exact: true })).toBeVisible({ timeout: 15_000 });
  await expect(page.getByText("যাচাই চলছে")).toBeVisible();

  const payment = await withDb(async (c) =>
    (
      await c.query(
        `select p.amount, p."transactionId", p.status from payments p join registrations r on r.id = p."registrationId" where r."registrationCode" = $1`,
        [code],
      )
    ).rows,
  );
  expect(payment).toEqual([{ amount: 3000, transactionId: trx, status: "PENDING" }]);

  // ── Status page with the wrong phone, then the right one ─
  await page.goto("/status");
  await page.getByLabel("Registration Code").fill(code);
  await page.getByLabel("Mobile Number").fill("01700000099");
  await page.getByRole("button", { name: /Find registration/ }).click();
  await expect(page.getByText("কোনো রেজিস্ট্রেশন পাওয়া যায়নি")).toBeVisible();

  await page.getByLabel("Mobile Number").fill(phone);
  await page.getByRole("button", { name: /Find registration/ }).click();
  await expect(page.getByText("Pending", { exact: true })).toBeVisible();
  await expect(page.getByText("যাচাই চলছে")).toBeVisible();
  await expect(page.getByRole("button", { name: /Pay now/ })).toHaveCount(0); // can't pay twice

  await page.screenshot({ path: `test-results/screens/${info.project.name}-status-after-payment.png`, fullPage: true });
});
