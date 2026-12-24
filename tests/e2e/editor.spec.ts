import { expect, test, type Page } from "@playwright/test";

test.skip(({ isMobile }) => isMobile, "desktop layout only");

function inspector(page: Page) {
  return page.getByRole("region", { name: "Inspector" });
}

function tableNode(page: Page, name: string) {
  return page.getByRole("group", { name: `Table ${name}`, exact: true });
}

async function addTable(page: Page, name: string) {
  await page.getByRole("region", { name: "Tables" }).getByRole("button", { name: "Add table" }).click();
  await inspector(page).getByLabel("Table name").fill(name);
  await expect(tableNode(page, name)).toBeVisible();
}

async function openNewProject(page: Page) {
  await page.goto("/editor");
  await expect(page).toHaveURL(/\/editor\/[\w-]+$/);
  await expect(page.getByText("Your diagram is empty")).toBeVisible();
}

async function waitUntilSaved(page: Page) {
  await expect(page.getByText("Saved", { exact: true })).toBeVisible();
}

test.beforeEach(({ page }) => openNewProject(page));

test("designs a table and keeps it after a reload", async ({ page }) => {
  await addTable(page, "customers");
  const panel = inspector(page);
  await panel.getByRole("button", { name: "Add column" }).first().click();
  await expect(panel.getByLabel("Column name").last()).toBeFocused();
  await page.keyboard.type("email");
  await panel.getByRole("button", { name: "Settings for email" }).click();
  await panel.getByLabel("Length").fill("320");
  await panel.getByLabel("Every value must be different (UNIQUE)").last().check();
  await expect(tableNode(page, "customers")).toContainText("emailvarchar(320)");

  await waitUntilSaved(page);
  await page.reload();
  await expect(tableNode(page, "customers")).toContainText("emailvarchar(320)");
});

test("connects tables by dragging, then changes the relationship", async ({ page }) => {
  await addTable(page, "customers");
  await addTable(page, "orders");
  await page.getByRole("button", { name: "Fit diagram to screen" }).click();
  await tableNode(page, "customers").hover();
  await tableNode(page, "customers")
    .getByTitle("Drag to another table to create a relationship")
    .dragTo(tableNode(page, "orders"));

  const dialog = page.getByRole("dialog", { name: "Add relationship" });
  await expect(dialog.getByLabel("First table")).toHaveValue(/.+/);
  await expect(dialog).toContainText("Each customers row can have many orders rows.");
  await expect(dialog).toContainText("Adds customer_id to orders.");
  await dialog.getByRole("button", { name: "Create relationship" }).click();
  await expect(tableNode(page, "orders")).toContainText("customer_idbigint");

  await inspector(page)
    .getByRole("radio", { name: /Many to many/ })
    .check();
  await expect(tableNode(page, "customer_orders")).toBeVisible();
  await expect(tableNode(page, "orders")).not.toContainText("customer_id");
  await inspector(page).getByRole("button", { name: "Delete relationship" }).click();
  await expect(tableNode(page, "customer_orders")).toBeHidden();
  await page.getByRole("button", { name: "Undo" }).click();
  await page.getByRole("region", { name: "Tables" }).getByRole("button", { name: "customer_orders" }).click();
  await inspector(page)
    .getByRole("button", { name: /customers.*customer_orders/ })
    .click();

  await inspector(page)
    .getByRole("radio", { name: /One to one/ })
    .check();
  await expect(tableNode(page, "customer_orders")).toBeHidden();
  await expect(tableNode(page, "orders")).toContainText("customer_id");
});

test("explains why a table without a primary key cannot be referenced", async ({ page }) => {
  await addTable(page, "logs");
  await inspector(page).getByRole("button", { name: "Remove id from the primary key" }).click();
  await page.keyboard.press("Alt+r");
  const dialog = page.getByRole("dialog", { name: "Add relationship" });
  await dialog.getByLabel("Second table", { exact: true }).selectOption("logs");
  await expect(dialog).toContainText("logs needs a primary key");
  await expect(dialog.getByRole("button", { name: "Create relationship" })).toBeDisabled();
});

test("undoes and redoes with the keyboard", async ({ page }) => {
  await addTable(page, "customers");
  await tableNode(page, "customers").click();
  await page.keyboard.press("Delete");
  await expect(tableNode(page, "customers")).toBeHidden();
  await page.keyboard.press("Control+z");
  await expect(tableNode(page, "customers")).toBeVisible();
  await page.keyboard.press("Control+Shift+z");
  await expect(tableNode(page, "customers")).toBeHidden();
});

test("moves a table as one undoable step", async ({ page }) => {
  await addTable(page, "customers");
  const node = tableNode(page, "customers");
  const before = await node.boundingBox();
  if (!before) throw new Error("The table is not visible");
  await page.mouse.move(before.x + 60, before.y + 15);
  await page.mouse.down();
  await page.mouse.move(before.x + 200, before.y + 115, { steps: 5 });
  await page.mouse.up();
  await expect.poll(async () => (await node.boundingBox())?.x).toBeGreaterThan(before.x + 50);
  await page.keyboard.press("Control+z");
  await expect.poll(async () => (await node.boundingBox())?.x).toBeCloseTo(before.x, 0);
});

test("points out duplicate names", async ({ page }) => {
  await addTable(page, "customers");
  await addTable(page, "Customers");
  await expect(inspector(page).getByRole("status")).toContainText("Another table has the same name.");
});

test("warns instead of overwriting changes from another tab", async ({ page, context }) => {
  await addTable(page, "customers");
  await waitUntilSaved(page);
  const other = await context.newPage();
  await other.goto(page.url());
  await addTable(other, "orders");
  await waitUntilSaved(other);

  await addTable(page, "invoices");
  await expect(page.getByText("This project was changed in another tab.")).toBeVisible();
  await page.getByRole("button", { name: "Load the other version" }).click();
  await expect(tableNode(page, "orders")).toBeVisible();
  await expect(tableNode(page, "invoices")).toBeHidden();
});
