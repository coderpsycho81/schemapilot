import { describe, expect, it } from "vitest";
import {
  addColumn,
  addTable,
  connectTables,
  EMPTY_DOCUMENT,
  fixFindings,
  inspectDesign,
  saveColumnSet,
  setColumnUnique,
  setPrimaryKey,
  updateColumn,
  validateSchema,
  type ColumnType,
  type SchemaDocument,
} from ".";

function design(tables: Record<string, Record<string, ColumnType["name"]>>): SchemaDocument {
  return Object.entries(tables).reduce((document, [table, columns]) => {
    const added = addTable(document, { id: table, name: table, position: { x: 0, y: 0 } });
    return Object.entries(columns).reduce((current, [name, type]) => {
      const id = `${table}.${name}`;
      const settings = type === "varchar" ? { name: type, length: 100 } : ({ name: type } as ColumnType);
      return updateColumn(addColumn(current, table, { id, name }), table, id, { type: settings });
    }, added);
  }, EMPTY_DOCUMENT);
}

const codes = (document: SchemaDocument) => inspectDesign(document).map(({ code }) => code);

function fixAll(document: SchemaDocument): SchemaDocument {
  return fixFindings(document, inspectDesign(document));
}

const connect = (document: SchemaDocument, parentTableId: string, childTableId: string) =>
  connectTables(document, { id: "link", parentTableId, childTableId, cardinality: "oneToMany" });

describe("primary keys", () => {
  it("uses an existing id column, and adds one otherwise", () => {
    const base = setPrimaryKey(design({ users: { email: "varchar" } }), "users", []);
    expect(codes(base)).toEqual(["primaryKeyMissing"]);
    const [reused] = fixAll(base).tables;
    expect(reused?.columns).toHaveLength(2);
    expect(reused?.primaryKey).toEqual([base.tables[0]?.columns[0]?.id]);

    const renamed = updateColumn(base, "users", base.tables[0]?.columns[0]?.id ?? "", { name: "number" });
    const [extended] = fixAll(renamed).tables;
    expect(extended?.columns.at(-1)).toMatchObject({
      name: "id",
      autoIncrement: true,
      type: { name: "bigint" },
    });
    expect(codes(fixAll(renamed))).toEqual([]);
  });

  it("does not repeat the error about a table without columns", () => {
    const empty = { ...EMPTY_DOCUMENT, ...design({ users: {} }) };
    const [table] = empty.tables;
    const bare = { ...empty, tables: table ? [{ ...table, columns: [], primaryKey: [] }] : [] };
    expect(codes(bare)).toEqual([]);
  });
});

describe("column types", () => {
  it.each([
    ["price", "double", "moneyIsApproximate", "decimal"],
    ["totalAmount", "real", "moneyIsApproximate", "decimal"],
    ["phone", "bigint", "codeStoredAsNumber", "varchar"],
    ["postal_code", "integer", "codeStoredAsNumber", "varchar"],
    ["created_at", "varchar", "dateStoredAsText", "timestamp"],
    ["birthDate", "text", "dateStoredAsText", "date"],
    ["quantity", "varchar", "numberStoredAsText", "integer"],
    ["fiyat", "varchar", "numberStoredAsText", "decimal"],
    ["is_active", "varchar", "flagStoredAsText", "boolean"],
  ] as const)("questions %s stored as %s", (name, type, code, suggested) => {
    const document = design({ things: { [name]: type } });
    expect(codes(document)).toEqual([code]);
    const fixed = fixAll(document);
    expect(fixed.tables[0]?.columns[1]?.type.name).toBe(suggested);
    expect(codes(fixed)).toEqual([]);
  });

  it.each([
    ["price", "decimal"],
    ["phone", "varchar"],
    ["at", "varchar"],
    ["is", "text"],
    ["candidate", "varchar"],
    ["priceless", "varchar"],
    ["format", "varchar"],
  ] as const)("accepts %s stored as %s", (name, type) => {
    expect(codes(design({ things: { [name]: type } }))).toEqual([]);
  });

  it("trusts an exact type that someone chose", () => {
    const document = updateColumn(design({ things: { price: "double" } }), "things", "things.price", {
      nativeTypes: { postgresql: "money" },
    });
    expect(codes(document)).toEqual([]);
  });
});

describe("relationships", () => {
  it("connects a column that names another table", () => {
    const document = design({ customers: {}, orders: { customer_id: "integer" } });
    expect(codes(document)).toEqual(["relationshipMissing"]);
    const fixed = fixAll(document);
    expect(fixed.tables[1]?.foreignKeys).toMatchObject([{ targetTableId: "customers" }]);
    expect(fixed.tables[1]?.columns[1]?.type.name).toBe("bigint");
    expect(validateSchema(fixed)).toEqual([]);
    expect(codes(fixed)).toEqual(["foreignKeyWithoutIndex"]);
  });

  it("never suggests keys that take their type from each other", () => {
    const base = design({ users: { account_id: "bigint" }, accounts: { user_id: "bigint" } });
    const keyed = setPrimaryKey(setPrimaryKey(base, "users", ["users.account_id"]), "accounts", [
      "accounts.user_id",
    ]);
    expect(validateSchema(fixAll(keyed))).toEqual([]);
  });

  it("asks for an index only when no key already covers the relationship", () => {
    const document = connect(design({ users: {}, posts: {} }), "users", "posts");
    expect(codes(document)).toEqual(["foreignKeyWithoutIndex"]);
    expect(codes(fixAll(document))).toEqual([]);

    const columnId = document.tables[1]?.foreignKeys[0]?.columns[0]?.columnId ?? "";
    expect(codes(setColumnUnique(document, "posts", columnId, true))).toEqual([]);
  });
});

describe("repetition", () => {
  it("finds indexes that another index or key covers", () => {
    const base = design({ users: { name: "varchar", city: "varchar" } });
    const wide = saveColumnSet(base, "users", "indexes", {
      id: "wide",
      columnIds: ["users.name", "users.city"],
    });
    const narrow = saveColumnSet(wide, "users", "indexes", { id: "narrow", columnIds: ["users.name"] });
    const other = saveColumnSet(narrow, "users", "indexes", { id: "other", columnIds: ["users.city"] });
    expect(codes(other)).toEqual(["indexRedundant"]);
    expect(fixAll(other).tables[0]?.indexes.map(({ id }) => id)).toEqual(["wide", "other"]);
  });

  it("keeps one of two equal indexes", () => {
    const twice = ["a", "b"].reduce(
      (document, id) => saveColumnSet(document, "users", "indexes", { id, columnIds: ["users.name"] }),
      design({ users: { name: "varchar" } }),
    );
    expect(fixAll(twice).tables[0]?.indexes).toHaveLength(1);
  });

  it("points out numbered columns, lists and copied details without changing them", () => {
    const document = connect(
      design({
        customers: { email: "varchar", phone1: "varchar", phone2: "varchar" },
        tags: {},
        orders: { customer_email: "varchar", tags: "text", product_ids: "varchar" },
      }),
      "customers",
      "orders",
    );
    const findings = inspectDesign(document).filter(({ fix }) => fix === null);
    expect(findings.map(({ code, columnIds }) => [code, columnIds])).toEqual([
      ["columnsRepeated", ["customers.phone1", "customers.phone2"]],
      ["listInColumn", ["orders.tags"]],
      ["listInColumn", ["orders.product_ids"]],
      ["detailCopied", ["orders.customer_email"]],
    ]);
    expect(fixFindings(document, findings)).toBe(document);
  });
});

it("ignores a finding that no longer applies", () => {
  const document = design({ things: { price: "double" } });
  const findings = inspectDesign(document);
  const fixed = fixFindings(document, findings);
  expect(fixFindings(fixed, findings)).toBe(fixed);
});
