import { expect, test } from "@playwright/test";

const SCRIPT = "CREATE TABLE books (id BIGINT PRIMARY KEY, title VARCHAR(100) NOT NULL);";

test("every page allows only its own scripts", async ({ request }) => {
  const policies = await Promise.all(
    ["/", "/projects", "/academy", "/missing-page"].map(async (path) => {
      const headers = (await request.get(path)).headers();
      expect(headers["x-content-type-options"]).toBe("nosniff");
      return headers["content-security-policy"] ?? "";
    }),
  );
  for (const policy of policies) {
    expect(policy).toMatch(/script-src 'self' 'nonce-[\w+/=]+' 'strict-dynamic';/);
    expect(policy).toContain("frame-ancestors 'none'");
  }
  expect(new Set(policies).size).toBe(policies.length);
});

test("the main features work within the security policy", async ({ page }) => {
  const problems: string[] = [];
  page.on("console", (message) => {
    if (/content security policy/i.test(message.text())) problems.push(message.text());
  });

  await page.goto("/projects");
  await page.getByRole("button", { name: "Import", exact: true }).click();
  await page.getByLabel("Or paste SQL").fill(SCRIPT);
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByRole("button", { name: "Create project" }).click();
  await expect(page).toHaveURL(/\/editor\//);
  await page.getByRole("tab", { name: "SQL", exact: true }).click();
  await expect(page.getByRole("textbox", { name: "Generated SQL" })).toContainText("CREATE TABLE books");
  for (const format of ["Image (PNG)", "PDF document"]) {
    await page.getByRole("button", { name: "Import and export" }).click();
    const download = page.waitForEvent("download");
    await page.getByRole("menuitem", { name: format }).click();
    await download;
  }
  await page.reload();
  await expect(page.getByLabel("Project name")).toBeVisible();
  expect(problems).toEqual([]);
});
