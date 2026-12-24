import { expect, test } from "@playwright/test";

for (const path of ["/", "/projects", "/academy"]) {
  test(`${path} shows who made SchemaPilot`, async ({ page }) => {
    await page.goto(path);
    const footer = page.getByRole("contentinfo");
    await expect(footer).toContainText("Presented by coderpsycho");
    await expect(footer.getByRole("link", { name: "GitHub" })).toHaveAttribute(
      "href",
      "https://github.com/coderpsycho81",
    );
    await expect(footer.getByRole("link", { name: "LinkedIn" })).toHaveAttribute(
      "href",
      "https://www.linkedin.com/in/abd%C3%BClkerimboztepe/",
    );
  });
}
