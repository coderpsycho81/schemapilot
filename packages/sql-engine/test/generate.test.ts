import { PGlite } from "@electric-sql/pglite";
import {
  addTable,
  createColumnType,
  DIALECTS,
  EMPTY_DOCUMENT,
  saveCheck,
  saveColumnSet,
  setColumnUnique,
  updateColumn,
  updateForeignKey,
  updateTable,
  type SchemaDocument,
} from "@schemapilot/schema-core";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { generatedType, generateSql } from "../src";
import { createNameAllocator, quoteName } from "../src/names";
import { RESERVED_WORDS } from "../src/reserved-words";
import { addColumn, createShop, randomSchema, relate, withTables } from "./schemas";

function issueCodes(document: SchemaDocument, dialect: (typeof DIALECTS)[number]): string[] {
  const result = generateSql(document, dialect);
  return result.status === "blocked" ? result.issues.map(({ code }) => code) : [];
}

describe("generateSql", () => {
  it.each(DIALECTS)("writes a shop for %s", async (dialect) => {
    const result = generateSql(createShop(), dialect);
    const text = result.status === "ready" ? result.sql : JSON.stringify(result.issues, null, 2);
    await expect(text).toMatchFileSnapshot(`expected/shop.${dialect}.sql`);
  });

  it("is deterministic and does not depend on canvas positions", async () => {
    await fc.assert(
      fc.property(randomSchema, fc.constantFrom(...DIALECTS), (document, dialect) => {
        const copy = JSON.parse(JSON.stringify(document)) as SchemaDocument;
        for (const position of Object.values(copy.layout)) position.x += 100;
        expect(generateSql(copy, dialect)).toEqual(generateSql(document, dialect));
      }),
    );
  });

  it("returns nothing for an empty design", () => {
    expect(generateSql(EMPTY_DOCUMENT, "sqlite")).toEqual({ status: "ready", sql: "", notes: [] });
  });

  it("offers no SQL while the design has problems", () => {
    expect(issueCodes(updateTable(withTables("a"), "a", { name: "" }), "postgresql")).toEqual([
      "tableNameMissing",
    ]);
  });

  it("keeps descriptions from leaving their comment", () => {
    const document = updateTable(withTables("a"), "a", { description: "x\n); DROP TABLE a; --\u2028y" });
    const result = generateSql(document, "sqlite");
    expect(result).toMatchObject({
      sql: expect.stringMatching(/^-- x \); DROP TABLE a; -- y\nCREATE TABLE a/) as string,
    });
  });
});

describe("dialect limits", () => {
  it("blocks names that a database reserves or cannot store", () => {
    expect(issueCodes(withTables("sqlite_stats"), "sqlite")).toEqual(["sqliteTableNameReserved"]);
    expect(issueCodes(addColumn(withTables("a"), "a", "xmin"), "postgresql")).toEqual([
      "postgresqlColumnNameReserved",
    ]);
    expect(issueCodes(withTables("🚀"), "mysql")).toEqual(["mysqlTableNameUnsupported"]);
    expect(issueCodes(withTables("🚀"), "postgresql")).toEqual([]);
  });

  it("blocks keys that MySQL cannot build", () => {
    const text = setColumnUnique(
      addColumn(withTables("a"), "a", "b", { type: { name: "text" } }),
      "a",
      "a.b",
      true,
    );
    expect(issueCodes(text, "mysql")).toEqual(["mysqlKeyNeedsLength"]);
    expect(issueCodes(text, "postgresql")).toEqual([]);
    const long = updateColumn(text, "a", "a.b", { type: { name: "varchar", length: 769 } });
    expect(issueCodes(long, "mysql")).toEqual(["mysqlKeyTooLong"]);
    const longest = updateColumn(text, "a", "a.b", { type: { name: "varchar", length: 768 } });
    expect(issueCodes(longest, "mysql")).toEqual([]);
  });

  it("blocks MySQL rows that are too large", () => {
    const type = { name: "varchar", length: 10_000 } as const;
    const document = addColumn(addColumn(withTables("a"), "a", "b", { type }), "a", "c", { type });
    expect(issueCodes(document, "mysql")).toEqual(["mysqlRowTooLarge"]);
  });

  it("blocks rules on columns that a MySQL foreign key changes", () => {
    let document = relate(withTables("users", "posts"), "users", "posts");
    document = updateForeignKey(document, "posts", "users>posts", { onUpdate: "cascade" });
    document = saveCheck(document, "posts", { id: "check", expression: "user_id > 0" });
    expect(issueCodes(document, "mysql")).toEqual(["mysqlCheckOnForeignKey"]);
    expect(issueCodes(document, "sqlite")).toEqual([]);
  });

  it("notes what a database will not do", () => {
    const result = generateSql(createShop(), "sqlite");
    expect(result.status === "ready" && result.notes.map(({ code }) => code)).toEqual([
      "sqliteForeignKeysOff",
      "sqliteStoredAsText",
      "sqliteLengthNotEnforced",
      "sqliteDecimalInexact",
    ]);
  });
});

describe("names", () => {
  it("are quoted only when needed", () => {
    expect(quoteName("users", '"')).toBe("users");
    expect(quoteName("order", "`")).toBe("`order`");
    expect(quoteName("Users", '"')).toBe('"Users"');
    expect(quoteName('a"b', '"')).toBe('"a""b"');
  });

  it("stay unique and within the length limit", () => {
    const allocate = createNameAllocator(["a_idx"]);
    expect(allocate(["A"], "_idx")).toBe("A_idx_2");
    const long = allocate(["ş".repeat(40)], "_idx");
    expect(long).toBe(`${"ş".repeat(29)}_idx`);
    expect(new TextEncoder().encode(allocate(["ş".repeat(40)], "_idx")).length).toBeLessThanOrEqual(63);
  });

  it("cover every word PostgreSQL reserves", async () => {
    const database = await PGlite.create();
    const { rows } = await database.query<{ word: string }>(
      "SELECT word FROM pg_get_keywords() WHERE catcode IN ('R', 'T')",
    );
    await database.close();
    expect(rows.filter(({ word }) => !RESERVED_WORDS.has(word))).toEqual([]);
  }, 60_000);

  it("of constraints do not collide across tables", () => {
    let document = addTable(withTables("a_b", "a"), { id: "c", name: "a_b_c_idx", position: { x: 0, y: 0 } });
    document = addColumn(addColumn(document, "a", "b_c"), "a_b", "c");
    document = saveColumnSet(document, "a", "indexes", { id: "one", columnIds: ["a.b_c"] });
    document = saveColumnSet(document, "a_b", "indexes", { id: "two", columnIds: ["a_b.c"] });
    const result = generateSql(document, "postgresql");
    const names = result.status === "ready" ? result.sql.match(/(?<=INDEX )\w+/g) : [];
    expect(names).toEqual(["a_b_c_idx_2", "a_b_c_idx_3"]);
  });
});

describe("generatedType", () => {
  it("shows the type a database will use", () => {
    const type = createColumnType("boolean");
    expect(DIALECTS.map((dialect) => generatedType({ type }, dialect))).toEqual([
      "BOOLEAN",
      "BOOLEAN",
      "INTEGER",
    ]);
  });
});
