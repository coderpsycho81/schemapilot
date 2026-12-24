import { DIALECTS, documentSchema, type Dialect, type SchemaDocument } from "@schemapilot/schema-core";
import { generateSql } from "@schemapilot/sql-engine";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { createShop, randomSchema } from "../../sql-engine/test/schemas";
import { editWithSql, parseSql } from "../src";

const RANDOM_RUNS = 300;

function sqlFor(document: SchemaDocument, dialect: Dialect): string | null {
  const result = generateSql(document, dialect);
  return result.status === "ready" ? result.sql : null;
}

describe.each(DIALECTS)("generated %s", (dialect) => {
  it("is read back completely", () => {
    const sql = sqlFor(createShop(), dialect) ?? "";
    const { document, reports } = parseSql(sql, dialect);
    expect(reports).toEqual([]);
    expect(documentSchema.safeParse(document).success).toBe(true);
    expect(sqlFor(document, dialect)).toBe(sql);
  });

  it("is read back completely for random designs", async () => {
    await fc.assert(
      fc.property(randomSchema, (design) => {
        const sql = sqlFor(design, dialect);
        if (sql === null) return;
        const { document, reports } = parseSql(sql, dialect);
        expect(reports.filter(({ code }) => code !== "nameReplaced")).toEqual([]);
        expect(documentSchema.safeParse(document).error).toBeUndefined();
        expect(sqlFor(document, dialect)).toBe(sql);
      }),
      { numRuns: RANDOM_RUNS },
    );
  });

  it("leaves the design untouched when it is applied without edits", async () => {
    await fc.assert(
      fc.property(randomSchema, (design) => {
        const sql = sqlFor(design, dialect);
        if (sql === null) return;
        const edit = editWithSql(design, sql, dialect);
        expect(edit?.changes).toEqual([]);
        if (design.tables.length > 0) expect(edit?.document).toBe(design);
      }),
      { numRuns: RANDOM_RUNS },
    );
  });
});
