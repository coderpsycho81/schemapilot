import { inspectDesign, validateSchema } from "@schemapilot/schema-core";
import { parseSql } from "@schemapilot/sql-import";
import { expect, it } from "vitest";
import { createExampleShop, EXAMPLE_SHOP_SQL } from "./example-shop";

it("is a complete design without anything to improve", () => {
  expect(parseSql(EXAMPLE_SHOP_SQL, "postgresql").reports).toEqual([]);
  const document = createExampleShop();
  expect(document.tables).toHaveLength(8);
  expect(validateSchema(document)).toEqual([]);
  expect(inspectDesign(document)).toEqual([]);
});
