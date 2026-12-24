import { expect, test, type Page } from "@playwright/test";

const coachOf = (page: Page) => page.getByRole("complementary", { name: "Lesson instructions" });

async function solveStep(page: Page) {
  const coach = coachOf(page);
  await coach.getByRole("button", { name: /Do it for me|Show me an example/ }).click();
  await expect(coach.getByText("Well done.")).toBeVisible();
  await coach.getByRole("button", { name: /Next|Finish lesson/ }).click();
}

test("finishes a lesson and remembers it", async ({ page }) => {
  const problems: string[] = [];
  page.on("pageerror", (error) => problems.push(error.message));
  page.on("console", (message) => {
    if (message.type() === "error") problems.push(message.text());
  });

  await page.goto("/");
  await page.getByRole("link", { name: /Start learning/ }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("SchemaPilot Academy");
  await page.getByRole("link", { name: "Start learning" }).click();

  const coach = coachOf(page);
  await expect(coach.getByText("Step 1 of 4")).toBeVisible();
  await coach.getByRole("button", { name: "Next" }).click();
  await coach.getByRole("button", { name: "Database", exact: true }).click();
  await expect(coach.getByText(/Each member is written once/)).toBeVisible();
  await coach.getByRole("button", { name: "Next" }).click();

  const books = page.getByRole("group", { name: "Table books", exact: true });
  await expect(books.locator("[data-guided]")).toBeVisible();
  await books.click();
  await expect(coach.getByText("Well done.")).toBeVisible();
  await expect(page.locator("[data-guided]")).toHaveCount(0);
  await coach.getByRole("button", { name: "Next" }).click();

  await coach.getByRole("button", { name: "It looks nicer" }).click();
  await expect(coach.getByRole("status")).toHaveText("Not quite. Try another answer.");
  await coach.getByRole("button", { name: "It stores each fact once" }).click();
  await expect(coach.getByRole("status")).toContainText("That's right.");
  await coach.getByRole("button", { name: "Finish lesson" }).click();
  await expect(coach.getByRole("heading", { name: "Lesson complete" })).toBeVisible();

  await coach.getByRole("link", { name: "Back to all lessons" }).click();
  await expect(page.getByText("1 of 10 lessons done")).toBeVisible();
  await page.reload();
  await expect(page.getByText("1 of 10 lessons done")).toBeVisible();
  await page.goto("/projects");
  await expect(page.getByText("No projects yet")).toBeVisible();
  expect(problems).toEqual([]);
});

test("continues where a lesson was left, and can start again", async ({ page }) => {
  await page.goto("/academy/tables");
  const coach = coachOf(page);
  await coach.getByRole("button", { name: "Next" }).click();
  await solveStep(page);
  await solveStep(page);
  await expect(coach.getByText("Step 4 of 4")).toBeVisible();

  await page.reload();
  await expect(coach.getByText("Step 4 of 4")).toBeVisible();
  await expect(page.getByRole("group", { name: "Table users", exact: true })).toContainText("city");

  await coach.getByRole("button", { name: "Restart lesson" }).click();
  await expect(coach.getByText("Step 1 of 4")).toBeVisible();
  await expect(page.getByRole("group", { name: "Table users", exact: true })).not.toContainText("city");
});

test("turns the final project into a project of one's own", async ({ page }) => {
  await page.goto("/academy/project");
  const coach = coachOf(page);
  await coach.getByRole("button", { name: "Next" }).click();
  await solveStep(page);
  await coach.getByRole("button", { name: "Keep as a project" }).click();
  await expect(page).toHaveURL(/\/editor\/[\w-]+$/);
  await expect(page.getByLabel("Project name")).toHaveValue("My first database");
  await expect(page.getByRole("group", { name: "Table bookings", exact: true })).toBeVisible();
});

test("answers unknown lessons with a translated page", async ({ page }) => {
  const response = await page.goto("/academy/missing");
  expect(response?.status()).toBe(404);
  await expect(page.getByRole("heading", { name: "Page not found" })).toBeVisible();
});

test.describe("in Turkish", () => {
  test.use({ locale: "tr-TR" });

  test("teaches in the language of the interface", async ({ page }) => {
    await page.goto("/academy/databases");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Veritabanı nedir?");
    await expect(page.getByRole("heading", { level: 2 }).first()).toHaveText(
      "Birbiriyle ilgili bilgilerin yeri",
    );
  });
});

test.describe("desktop", () => {
  test.skip(({ isMobile }) => isMobile, "desktop layout only");

  test("builds the first table by hand, guided by highlights", async ({ page }) => {
    await page.goto("/academy/first-table");
    const coach = coachOf(page);
    const next = coach.getByRole("button", { name: "Next" });
    await next.click();
    await expect(coach.getByRole("button", { name: "Skip" })).toBeVisible();

    await page.getByRole("region", { name: "Diagram" }).getByRole("button", { name: "Add table" }).click();
    await next.click();
    const tableName = page.getByLabel("Table name");
    await expect(tableName).toHaveAttribute("data-guided");
    await tableName.fill("books");
    await next.click();

    for (const name of ["title", "author"]) {
      await page.getByText("Add column", { exact: true }).click();
      await page.keyboard.type(name);
      await page.keyboard.press("Tab");
    }
    await expect(coach.getByText("You have designed your first table.")).toBeVisible();
  });

  test("connects tables by hand and chooses what a deletion does", async ({ page }) => {
    await page.goto("/academy/foreign-keys");
    const coach = coachOf(page);
    await coach.getByRole("button", { name: "Next" }).click();
    await page.getByRole("button", { name: "Add relationship" }).click();
    await page.getByLabel("First table", { exact: true }).selectOption({ label: "customers" });
    await page.getByLabel("Second table", { exact: true }).selectOption({ label: "orders" });
    await page.getByRole("button", { name: "Create relationship" }).click();
    await coach.getByRole("button", { name: "Next" }).click();
    await page.getByLabel("When a row in customers is deleted").selectOption("cascade");
    await expect(coach.getByText("Well done.")).toBeVisible();
  });

  test("shows the essentials first and every setting on request", async ({ page }) => {
    await page.goto("/editor");
    await page
      .getByRole("region", { name: "Tables" })
      .getByRole("button", { name: "Add from template" })
      .click();
    await page.getByRole("menuitem", { name: /Users/ }).click();
    const inspector = page.getByRole("region", { name: "Inspector" });
    await expect(inspector.getByLabel("Table name")).toHaveValue("users");
    await expect(inspector.getByRole("heading", { name: "Indexes" })).toBeHidden();
    const types = inspector.getByLabel("Data type").first().locator("option");
    const beginnerTypes = await types.count();

    await inspector.getByRole("button", { name: "Explain: Primary key" }).click();
    await expect(page.getByText(/identifies each row. It is never empty/)).toBeVisible();
    await page.keyboard.press("Escape");

    await page.getByRole("group", { name: "Mode" }).getByRole("button", { name: "Advanced" }).click();
    await expect(inspector.getByRole("heading", { name: "Indexes" })).toBeVisible();
    await expect(inspector.getByRole("button", { name: /^Explain:/ })).toHaveCount(0);
    expect(await types.count()).toBeGreaterThan(beginnerTypes);

    await page.reload();
    await expect(
      page.getByRole("group", { name: "Mode" }).getByRole("button", { name: "Advanced" }),
    ).toHaveAttribute("aria-pressed", "true");
  });
});

test.describe("mobile", () => {
  test.skip(({ isMobile }) => !isMobile, "compact layout only");

  test("leads through the panels by touch", async ({ page }) => {
    await page.goto("/academy/tables");
    const coach = coachOf(page);
    await coach.getByRole("button", { name: "Next" }).tap();
    await page.getByRole("group", { name: "Table users", exact: true }).tap();
    await coach.getByRole("button", { name: "Next" }).tap();

    const edit = page.getByRole("button", { name: "Edit users" });
    await expect(edit).toHaveAttribute("data-guided");
    await edit.tap();
    const addColumn = page.getByText("Add column", { exact: true });
    await expect(addColumn).toHaveAttribute("data-guided");
    await addColumn.tap();
    await page.keyboard.type("city");
    await expect(coach.getByText("Well done.")).toBeVisible();

    await coach.getByRole("button", { name: "Hide instructions" }).tap();
    await expect(coach.getByText("Well done.")).toBeHidden();
  });
});
