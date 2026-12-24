import { expect, test, type Page } from "@playwright/test";

const tables = (page: Page) => page.getByRole("region", { name: "Tables" });

test("explains findings, fixes them in one step and leads to the table", async ({ page, isMobile }) => {
  await page.goto("/editor");
  if (isMobile) await page.getByRole("tab", { name: "Tables" }).click();
  const addTable = tables(page).getByRole("button", { name: "Add table", exact: true });
  await expect(addTable).toBeVisible();
  await addTable.click();
  await page.getByLabel("Table name").fill("products");
  await page.getByText("Add column", { exact: true }).click();
  await page.getByLabel("Column name").last().fill("created_at");
  if (isMobile) await page.getByRole("button", { name: "Back" }).click();

  await page.getByRole("tab", { name: /Schema Inspector/ }).click();
  const check = page.getByRole("region", { name: "Schema Inspector" });
  await expect(check).toContainText("No errors, 1 piece of advice");
  await expect(check).toContainText("Date stored as text");
  await expect(check).toContainText("What to do:");
  await expect(check).toContainText("products.created_at → timestamp");

  await check.getByRole("button", { name: "Fix products.created_at" }).click();
  await expect(check).toContainText("No problems found");
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(check).toContainText("Date stored as text");

  await check.getByRole("button", { name: "products.created_at → timestamp", exact: true }).click();
  await expect(page.getByLabel("Table name")).toHaveValue("products");
});
