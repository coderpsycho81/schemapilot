import { expect, test, type Page } from "@playwright/test";

async function expectNoHorizontalOverflow(page: Page) {
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
}

test("opens the workspace from the landing page without console errors", async ({ page }) => {
  const problems: string[] = [];
  page.on("pageerror", (error) => problems.push(error.message));
  page.on("console", (message) => {
    if (message.type() === "error") problems.push(message.text());
  });

  await page.goto("/");
  await expectNoHorizontalOverflow(page);
  await page.getByRole("link", { name: /Start designing/ }).click();
  await expect(page).toHaveURL(/\/editor\/[\w-]+$/);
  await expect(page.getByRole("region", { name: "Diagram" })).toBeVisible();
  await expectNoHorizontalOverflow(page);
  expect(problems).toEqual([]);
});

test("shows a translated page for unknown addresses", async ({ page }) => {
  const response = await page.goto("/missing");
  expect(response?.status()).toBe(404);
  await expect(page.getByRole("heading", { name: "Page not found" })).toBeVisible();
});

test.describe("desktop", () => {
  test.skip(({ isMobile }) => isMobile, "desktop layout only");

  test("collapses, restores and remembers panels", async ({ page }) => {
    await page.goto("/editor");
    const sqlPanel = page.getByRole("region", { name: "SQL" });
    const toggle = page.getByRole("button", { name: "Toggle SQL panel" });
    await expect(sqlPanel).toBeVisible();

    await toggle.click();
    await expect(toggle).toHaveAttribute("aria-pressed", "false");
    await expect(sqlPanel).toBeHidden();

    await page.reload();
    await expect(toggle).toHaveAttribute("aria-pressed", "false");

    await toggle.click();
    await expect(toggle).toHaveAttribute("aria-pressed", "true");
    await expect(sqlPanel).toBeVisible();
  });

  test("resizes panels from the keyboard", async ({ page }) => {
    await page.goto("/editor");
    const panel = page.getByRole("region", { name: "Tables" });
    const before = (await panel.boundingBox())?.width ?? 0;
    await page.getByRole("separator", { name: "Resize tables panel" }).focus();
    await page.keyboard.press("ArrowRight");
    await expect.poll(async () => (await panel.boundingBox())?.width ?? 0).toBeGreaterThan(before);
  });
});

test.describe("mobile", () => {
  test.skip(({ isMobile }) => !isMobile, "compact layout only");

  test("designs a table by touch", async ({ page }) => {
    await page.goto("/editor");
    await page.getByRole("tab", { name: "Tables" }).tap();
    await page.getByRole("button", { name: "Add table" }).tap();
    await page.getByLabel("Table name").fill("customers");
    await page.getByRole("button", { name: "Back" }).tap();
    await expect(page.getByRole("button", { name: "customers" })).toBeVisible();

    await page.getByRole("tab", { name: "Diagram" }).tap();
    await expect(page.getByRole("region", { name: "Tables" })).toBeHidden();
    await expect(page.getByRole("group", { name: "Table customers" })).toBeVisible();
    await page.getByRole("button", { name: "Edit customers" }).tap();
    await expect(page.getByLabel("Table name")).toHaveValue("customers");
    await expectNoHorizontalOverflow(page);
  });
});
