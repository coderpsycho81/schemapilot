import { expect, test } from "@playwright/test";

test("creates, renames, duplicates and deletes projects", async ({ page }) => {
  await page.goto("/projects");
  await expect(page.getByText("No projects yet")).toBeVisible();
  await page.getByRole("button", { name: "New project" }).click();
  await expect(page).toHaveURL(/\/editor\/[\w-]+$/);
  await page.getByRole("link", { name: "All projects" }).click();

  await page.getByRole("button", { name: "Actions for Untitled project" }).click();
  await page.getByRole("menuitem", { name: "Rename" }).click();
  await page.getByLabel("Project name").fill("Shop");
  await page.getByRole("button", { name: "Save name" }).click();
  await expect(page.getByRole("link", { name: "Shop", exact: true })).toBeVisible();

  await page.getByRole("button", { name: "Actions for Shop" }).click();
  await page.getByRole("menuitem", { name: "Duplicate" }).click();
  await expect(page.getByRole("link", { name: "Shop copy" })).toBeVisible();

  await page.getByRole("button", { name: "Actions for Shop copy" }).click();
  await page.getByRole("menuitem", { name: "Delete" }).click();
  await page.getByRole("button", { name: "Delete project" }).click();
  await expect(page.getByRole("link", { name: "Shop copy" })).toBeHidden();
  await expect(page.getByRole("link", { name: "Shop", exact: true })).toBeVisible();
});

test("explains when a project does not exist", async ({ page }) => {
  await page.goto("/editor/missing");
  await expect(page.getByRole("heading", { name: "Project not found" })).toBeVisible();
});

test("opens an example project", async ({ page, isMobile }) => {
  await page.goto("/projects");
  await page.getByRole("button", { name: "Open an example" }).click();
  await expect(page.getByLabel("Project name")).toHaveValue("Online store");
  if (isMobile) await page.getByRole("tab", { name: "Tables" }).click();
  await expect(page.getByRole("button", { name: /^order_items/ }).first()).toBeVisible();
});
