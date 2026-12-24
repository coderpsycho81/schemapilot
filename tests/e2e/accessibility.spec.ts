import { AxeBuilder } from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

const SCRIPT = `CREATE TABLE authors (id BIGINT PRIMARY KEY, name VARCHAR(80) NOT NULL);
CREATE TABLE books (id BIGINT PRIMARY KEY, author_id BIGINT NOT NULL REFERENCES authors (id), price FLOAT);
CREATE TABLE notes (body TEXT);`;

async function expectNoViolations(page: Page, screen: string) {
  const { violations } = await new AxeBuilder({ page }).analyze();
  const findings = violations.map(({ id, nodes }) => `${id}: ${nodes.map(({ html }) => html).join("\n  ")}`);
  expect.soft(findings, screen).toEqual([]);
}

for (const theme of ["dark", "light"] as const) {
  test.describe(`${theme} theme`, () => {
    test.use({ contextOptions: { reducedMotion: "reduce" } });

    test.beforeEach(async ({ context, baseURL }) => {
      await context.addCookies([{ name: "sp_theme", value: theme, url: baseURL ?? "" }]);
    });

    test("pages have no detectable accessibility problems", async ({ page }) => {
      for (const path of ["/", "/projects", "/academy", "/academy/databases"]) {
        await page.goto(path);
        await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
        await expect(page.getByRole("heading").first()).toBeVisible();
        await expectNoViolations(page, path);
      }
    });

    test("the editor and its dialogs have no detectable accessibility problems", async ({
      page,
      isMobile,
    }) => {
      test.slow();
      await page.goto("/projects");
      await page.getByRole("button", { name: "Import", exact: true }).click();
      await expectNoViolations(page, "import: choose a file");
      await page.getByLabel("Or paste SQL").fill(SCRIPT);
      await page.getByRole("button", { name: "Continue" }).click();
      await expectNoViolations(page, "import: review");
      await page.getByRole("button", { name: "Create project" }).click();
      await expect(page).toHaveURL(/\/editor\//);
      await expectNoViolations(page, "diagram");

      if (isMobile) await page.getByRole("tab", { name: "Tables" }).click();
      await page
        .getByRole("button", { name: /^books/ })
        .first()
        .click();
      await expect(page.getByLabel("Table name")).toBeVisible();
      await expectNoViolations(page, "inspector");
      if (isMobile) await page.getByRole("button", { name: "Back" }).click();

      await page.getByRole("tab", { name: /^Schema Inspector|^Check/ }).click();
      await expectNoViolations(page, "schema inspector");
      await page.getByRole("tab", { name: "SQL", exact: true }).click();
      await expect(page.getByRole("textbox", { name: "Generated SQL" })).toBeVisible();
      await expectNoViolations(page, "SQL");
      await page.getByRole("button", { name: "Edit as SQL" }).click();
      await expect(page.getByRole("textbox", { name: "SQL to edit" })).toBeVisible();
      await expectNoViolations(page, "edit as SQL");
    });
  });
}
