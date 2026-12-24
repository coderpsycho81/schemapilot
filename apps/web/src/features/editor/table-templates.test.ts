import { DIALECTS, EMPTY_DOCUMENT, validateSchema } from "@schemapilot/schema-core";
import { generateSql } from "@schemapilot/sql-engine";
import { expect, it } from "vitest";
import { addTableFromTemplate, TABLE_TEMPLATE_NAMES } from "./table-templates";

it.each(TABLE_TEMPLATE_NAMES)("adds a %s table that needs no corrections", (name) => {
  const position = { x: 40, y: 80 };
  const document = addTableFromTemplate(EMPTY_DOCUMENT, name, { id: "added", position });
  expect(document.tables.map((table) => table.name)).toEqual([name]);
  expect(document.layout).toEqual({ added: position });
  expect(validateSchema(document)).toEqual([]);
  for (const dialect of DIALECTS) expect(generateSql(document, dialect).status).toBe("ready");
});

it("gives a second table from the same template its own name", () => {
  const position = { x: 0, y: 0 };
  const first = addTableFromTemplate(EMPTY_DOCUMENT, "users", { id: "a", position });
  const [, second] = addTableFromTemplate(first, "users", { id: "b", position }).tables;
  expect(second?.name).toBe("users_2");
});
