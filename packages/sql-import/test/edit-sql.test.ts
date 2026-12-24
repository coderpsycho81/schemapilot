import {
  addColumn,
  connectTables,
  findTable,
  updateColumn,
  type SchemaDocument,
} from "@schemapilot/schema-core";
import { generateSql } from "@schemapilot/sql-engine";
import { describe, expect, it } from "vitest";
import { createShop, withTables } from "../../sql-engine/test/schemas";
import { editWithSql } from "../src";

function edit(document: SchemaDocument, change: (sql: string) => string) {
  const generated = generateSql(document, "postgresql");
  if (generated.status === "blocked") throw new Error("The design has problems");
  const sql = change(generated.sql);
  expect(sql).not.toBe(generated.sql);
  const result = editWithSql(document, sql, "postgresql");
  if (!result) throw new Error("The design has no SQL");
  return result;
}

describe("editWithSql", () => {
  const shop = createShop();

  it("changes only what was edited", () => {
    const { document, changes } = edit(shop, (sql) =>
      sql.replace("price NUMERIC(10, 2) NOT NULL", "price NUMERIC(12, 2)"),
    );
    expect(changes).toEqual([
      { kind: "columnChanged", table: "products", column: "price", aspects: ["type", "nullable"] },
    ]);
    const products = findTable(document, "products");
    expect(products?.columns.find(({ id }) => id === "products.price")).toMatchObject({
      type: { name: "decimal", precision: 12 },
      nullable: true,
    });
    expect(document.tables.filter((table) => table.id !== "products")).toEqual(
      shop.tables.filter((table) => table.id !== "products"),
    );
    expect(document.layout).toEqual(shop.layout);
  });

  it("keeps details that only other databases show", () => {
    const exact = updateColumn(shop, "products", "products.price", {
      nativeTypes: { mysql: "double unsigned" },
    });
    const { document } = edit(exact, (sql) =>
      sql.replace("price NUMERIC(10, 2) NOT NULL", "price NUMERIC(10, 2)"),
    );
    const price = findTable(document, "products")?.columns.find(({ id }) => id === "products.price");
    expect(price).toMatchObject({ nullable: true, nativeTypes: { mysql: "double unsigned" } });
  });

  it("recognizes renamed columns and tables", () => {
    const column = edit(shop, (sql) => sql.replaceAll("first_name", "given_name"));
    expect(column.changes).toEqual([
      { kind: "columnRenamed", table: "customers", column: "given_name", from: "first_name" },
    ]);
    expect(findTable(column.document, "customers")?.indexes).toEqual(findTable(shop, "customers")?.indexes);

    const table = edit(shop, (sql) =>
      sql
        .replaceAll(/\btags\b(?! \()/g, "labels")
        .replace("TABLE tags", "TABLE labels")
        .replace("REFERENCES tags", "REFERENCES labels"),
    );
    expect(table.changes).toEqual([{ kind: "tableRenamed", table: "labels", from: "tags" }]);
    expect(findTable(table.document, "tags")?.name).toBe("labels");
  });

  it("adds and removes tables, columns and keys", () => {
    const { document, changes, addedTableIds } = edit(shop, (sql) =>
      sql
        .replace("  sku UUID NOT NULL DEFAULT gen_random_uuid(),\n", "")
        .replace(
          "ON DELETE CASCADE\n);\n\nCREATE TABLE products",
          "ON DELETE RESTRICT\n);\n\nCREATE TABLE products",
        )
        .concat("CREATE TABLE notes (id bigint PRIMARY KEY, tag_id bigint REFERENCES tags);"),
    );
    expect(changes).toEqual([
      { kind: "tableChanged", table: "order", aspects: ["foreignKeys"] },
      { kind: "columnRemoved", table: "products", column: "sku" },
      { kind: "tableAdded", table: "notes" },
    ]);
    expect(addedTableIds).toHaveLength(1);
    expect(findTable(document, addedTableIds[0] ?? "")?.foreignKeys).toMatchObject([
      { targetTableId: "tags" },
    ]);
    expect(findTable(document, "order")?.foreignKeys).toMatchObject([
      { id: "customers>order", onDelete: "restrict" },
    ]);
  });

  it("starts a design from nothing", () => {
    const result = editWithSql(withTables(), "CREATE TABLE a (id bigint PRIMARY KEY);", "postgresql");
    expect(result?.changes).toEqual([{ kind: "tableAdded", table: "a" }]);
  });

  it("returns nothing while the design has problems", () => {
    expect(editWithSql(withTables(""), "", "postgresql")).toBeNull();
  });

  it("does not modify the original design", () => {
    let design = withTables("a", "b");
    design = connectTables(design, {
      id: "k",
      parentTableId: "a",
      childTableId: "b",
      cardinality: "oneToMany",
    });
    design = addColumn(design, "b", { id: "note", name: "note" });
    const copy = structuredClone(design);
    edit(design, (sql) => sql.replace("PRIMARY KEY", "").replace("note VARCHAR(255) NOT NULL", "note TEXT"));
    expect(design).toEqual(copy);
  });
});
