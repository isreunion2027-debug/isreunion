import { expect, test } from "@playwright/test";

const PAGES = [
  { path: "/", heading: /Back to where/ },
  { path: "/about", heading: /স্মৃতির আঙিনায়/ },
  { path: "/event", heading: /Reunion/ },
  { path: "/register", heading: /Join the Reunion/ },
  { path: "/payment", heading: /Payment/ },
  { path: "/status", heading: /Registration Status/ },
];

for (const p of PAGES) {
  test(`${p.path} renders without errors or horizontal scroll`, async ({ page }, info) => {
    const problems: string[] = [];
    page.on("console", (m) => {
      if (m.type() === "error") problems.push(m.text());
    });
    page.on("pageerror", (e) => problems.push(e.message));

    const res = await page.goto(p.path);
    expect(res?.status()).toBe(200);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(p.heading);

    // Security headers are present on every page
    expect(res?.headers()["content-security-policy"]).toContain("frame-ancestors 'none'");
    expect(res?.headers()["x-powered-by"]).toBeUndefined();

    // No sideways scrolling on any screen size
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(0);

    await page.screenshot({
      path: `test-results/screens/${info.project.name}${p.path === "/" ? "-home" : p.path.replace("/", "-")}.png`,
      fullPage: true,
    });
    expect(problems, problems.join("\n")).toEqual([]);
  });
}

test("mobile menu opens and navigates", async ({ page, isMobile }) => {
  test.skip(!isMobile, "mobile only");
  await page.goto("/");
  // The desktop CTA must be hidden on phones (it lives in the menu instead)
  await expect(page.locator("header").getByRole("link", { name: /Join the Reunion/ })).toBeHidden();
  await page.getByRole("button", { name: "Open menu" }).click();
  const nav = page.locator("#mobile-nav");
  await expect(nav).toBeVisible();
  await nav.getByRole("link", { name: "Event" }).click();
  await expect(page).toHaveURL(/\/event$/);
  await expect(page.locator("#mobile-nav")).toBeHidden();
});

test("unknown pages show the 404 page", async ({ page }) => {
  const res = await page.goto("/does-not-exist");
  expect(res?.status()).toBe(404);
  await expect(page.getByText("পেজটি খুঁজে পাওয়া যায়নি")).toBeVisible();
});
