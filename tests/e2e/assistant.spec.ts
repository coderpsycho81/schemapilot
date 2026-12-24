import { expect, test, type Page } from "@playwright/test";
import proposal from "../fixtures/schema-proposal.json" with { type: "json" };

const tables = (page: Page) => page.getByRole("region", { name: "Tables" });
const openButton = (page: Page) => tables(page).getByRole("button", { name: "Describe a database" });

async function openTables(page: Page, isMobile: boolean) {
  await page.goto("/editor");
  if (isMobile) await page.getByRole("tab", { name: "Tables" }).click();
}

async function mockAssistant(page: Page, answer: { status: number; json: unknown }) {
  await page.route("**/api/assistant", (route) =>
    route.fulfill(route.request().method() === "GET" ? { json: { available: true } } : answer),
  );
}

test("is hidden when no assistant is set up", async ({ page, isMobile }) => {
  const status = page.waitForResponse("**/api/assistant");
  await openTables(page, isMobile);
  expect(await (await status).json()).toEqual({ available: false });
  await expect(tables(page).getByRole("button", { name: "Add table", exact: true })).toBeVisible();
  await expect(openButton(page)).toBeHidden();
});

test("adds a proposal only after it is accepted, as one step", async ({ page, isMobile }) => {
  await mockAssistant(page, { status: 200, json: proposal });
  await openTables(page, isMobile);
  await openButton(page).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByRole("button", { name: "Suggest a design" })).toBeDisabled();
  await dialog.getByLabel("What is the database for?").fill("An online store with orders");
  await dialog.getByRole("button", { name: "Suggest a design" }).click();

  await expect(dialog).toContainText("6 new tables");
  await expect(dialog).toContainText("Each order item keeps the price at the time of sale");
  await expect(page.getByText("No tables yet").first()).toBeAttached();

  await dialog.getByRole("button", { name: "Add to my design" }).click();
  await expect(tables(page).getByRole("button", { name: "order_items" })).toBeVisible();
  await expect(tables(page).getByRole("button", { name: "product_categories" })).toBeVisible();
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(tables(page).getByRole("button", { name: "order_items" })).toBeHidden();
});

test("explains a failure and keeps the description", async ({ page, isMobile }) => {
  await mockAssistant(page, { status: 429, json: { error: "busy" } });
  await openTables(page, isMobile);
  await openButton(page).click();
  const field = page.getByLabel("What is the database for?");
  await field.fill("An online store with orders");
  await page.getByRole("button", { name: "Suggest a design" }).click();
  await expect(page.getByText("The assistant has reached its limit.")).toBeVisible();
  await expect(field).toHaveValue("An online store with orders");
});
