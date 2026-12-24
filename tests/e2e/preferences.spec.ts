import { expect, test } from "@playwright/test";

const ENGLISH_HEADLINE = "Draw your database. See how it connects.";
const TURKISH_HEADLINE = "Veritabanınızı çizin. Bağlantıları görün.";

test.describe("with a Turkish browser", () => {
  test.use({ locale: "tr-TR" });

  test("starts in Turkish without saving a preference", async ({ page, context }) => {
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(TURKISH_HEADLINE);
    await expect(page.locator("html")).toHaveAttribute("lang", "tr");
    await expect(page).toHaveTitle("SchemaPilot: görsel veritabanı tasarımı");
    expect(await context.cookies()).toEqual([]);
  });

  test("keeps an explicit choice of English after a reload", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "Dil: Türkçe" }).click();
    await page.getByRole("menuitemradio", { name: "English" }).click();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(ENGLISH_HEADLINE);
    await expect(page.locator("html")).toHaveAttribute("lang", "en");
    await expect(page).toHaveTitle("SchemaPilot: visual database design");

    await page.reload();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(ENGLISH_HEADLINE);
  });
});

test.describe("with an unsupported browser language", () => {
  test.use({ locale: "de-DE" });

  test("falls back to English", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(ENGLISH_HEADLINE);
  });
});

test("asks the browser for its language when the request names none", async ({ browser, baseURL }) => {
  const context = await browser.newContext({ baseURL, locale: "tr-TR" });
  const page = await context.newPage();
  await page.route("/", async (route) => {
    const response = await fetch(new URL("/", baseURL), { headers: { "accept-language": "" } });
    await route.fulfill({ contentType: "text/html", body: await response.text() });
  });
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(TURKISH_HEADLINE);
  await context.close();
});

test("starts dark and remembers the light theme", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await page.getByRole("button", { name: "Switch to light theme" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");

  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  await expect(page.getByRole("button", { name: "Switch to dark theme" })).toBeVisible();
});

test("pages fit narrow phones in both languages", async ({ page, context, baseURL }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  for (const locale of ["en", "tr"]) {
    await context.addCookies([{ name: "sp_locale", value: locale, url: baseURL ?? "" }]);
    for (const path of ["/", "/projects", "/academy", "/academy/databases", "/editor"]) {
      await page.goto(path);
      await expect(page.getByRole("heading").first()).toBeAttached();
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect.soft(overflow, `${path} in ${locale}`).toBe(0);
    }
  }
});
