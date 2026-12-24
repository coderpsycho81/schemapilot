import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import * as commands from "./commands";
import { createColumnType, COLUMN_TYPE_NAMES } from "./data-types";
import { documentSchema, EMPTY_DOCUMENT, type SchemaDocument, type Table } from "./model";
import { foreignKeyCardinality, isUnique, junctionSides } from "./queries";
import { validateSchema } from "./validation";

const ORIGIN = { x: 0, y: 0 };

function withTables(...names: string[]): SchemaDocument {
  return names.reduce(
    (document, name) => commands.addTable(document, { id: name, name, position: ORIGIN }),
    EMPTY_DOCUMENT,
  );
}

function table(document: SchemaDocument, id: string): Table {
  const found = document.tables.find((candidate) => candidate.id === id);
  if (!found) throw new Error(`Missing table ${id}`);
  return found;
}

function column(document: SchemaDocument, tableId: string, name: string) {
  const found = table(document, tableId).columns.find((candidate) => candidate.name === name);
  if (!found) throw new Error(`Missing column ${tableId}.${name}`);
  return found;
}

function connect(document: SchemaDocument, cardinality: "oneToOne" | "oneToMany" | "manyToMany") {
  return commands.connectTables(document, {
    id: "relationship",
    parentTableId: "customers",
    childTableId: "orders",
    cardinality,
  });
}

describe("tables", () => {
  it("start with an auto-incrementing primary key", () => {
    const document = withTables("customers");
    const id = column(document, "customers", "id");
    expect(id).toMatchObject({ autoIncrement: true, nullable: false, type: { name: "bigint" } });
    expect(table(document, "customers").primaryKey).toEqual([id.id]);
  });

  it("get a free name when the requested one is taken in any letter case", () => {
    const document = commands.addTable(withTables("Users"), { id: "b", name: "users", position: ORIGIN });
    expect(table(document, "b").name).toBe("users_2");
  });

  it("take their incoming foreign keys with them when removed, but leave the columns", () => {
    const document = commands.removeTables(connect(withTables("customers", "orders"), "oneToMany"), [
      "customers",
    ]);
    expect(table(document, "orders").foreignKeys).toEqual([]);
    expect(column(document, "orders", "customer_id")).toBeDefined();
    expect(document.layout).not.toHaveProperty("customers");
  });

  it("return the same document when nothing changes", () => {
    const document = withTables("customers");
    expect(commands.updateTable(document, "customers", { name: "customers" })).toBe(document);
    expect(commands.moveTables(document, { customers: ORIGIN })).toBe(document);
  });
});

describe("relationships", () => {
  it("one-to-many adds a typed foreign key column to the child", () => {
    const document = connect(withTables("customers", "orders"), "oneToMany");
    const orders = table(document, "orders");
    expect(column(document, "orders", "customer_id")).toMatchObject({
      type: { name: "bigint" },
      autoIncrement: false,
      nullable: false,
    });
    expect(foreignKeyCardinality(orders, orders.foreignKeys[0]!)).toBe("oneToMany");
  });

  it("one-to-one also makes the foreign key unique", () => {
    const orders = table(connect(withTables("customers", "orders"), "oneToOne"), "orders");
    expect(foreignKeyCardinality(orders, orders.foreignKeys[0]!)).toBe("oneToOne");
  });

  it("many-to-many creates a junction table keyed by both sides", () => {
    const junction = table(connect(withTables("customers", "orders"), "manyToMany"), "relationship");
    expect(junction.name).toBe("customer_orders");
    expect(junctionSides(junction)?.map((key) => key.targetTableId)).toEqual(["customers", "orders"]);
    expect(junction.primaryKey).toEqual(junction.columns.map(({ id }) => id));
  });

  it("references every column of a composite primary key", () => {
    let document = commands.addColumn(withTables("customers", "orders"), "customers", {
      id: "region",
      name: "region",
    });
    document = commands.setPrimaryKey(document, "customers", [
      column(document, "customers", "id").id,
      "region",
    ]);
    document = connect(document, "oneToMany");
    expect(table(document, "orders").columns.map(({ name }) => name)).toEqual([
      "id",
      "customer_id",
      "customer_region",
    ]);
  });

  it("allow a table to reference itself with an optional column", () => {
    const document = commands.connectTables(withTables("employees"), {
      id: "manager",
      parentTableId: "employees",
      childTableId: "employees",
      cardinality: "oneToMany",
    });
    expect(column(document, "employees", "parent_id").nullable).toBe(true);
  });

  it("refuse a parent without a primary key", () => {
    const document = commands.setPrimaryKey(withTables("customers", "orders"), "customers", []);
    expect(() => connect(document, "oneToMany")).toThrow(commands.SchemaCommandError);
  });

  it("convert between every cardinality", () => {
    let document = connect(withTables("customers", "orders"), "oneToMany");
    document = commands.setCardinality(document, "orders", "relationship", "oneToOne", "unused");
    expect(isUnique(table(document, "orders"), [column(document, "orders", "customer_id").id])).toBe(true);

    document = commands.setCardinality(document, "orders", "relationship", "manyToMany", "junction");
    expect(table(document, "orders").columns.map(({ name }) => name)).toEqual(["id"]);
    const junction = table(document, "junction");

    document = commands.setCardinality(
      document,
      "junction",
      junction.foreignKeys[0]!.id,
      "oneToMany",
      "again",
    );
    expect(document.tables.map(({ id }) => id)).toEqual(["customers", "orders"]);
    expect(table(document, "orders").foreignKeys[0]).toMatchObject({
      id: "again",
      targetTableId: "customers",
    });
  });

  it("keep a junction table that has columns of its own", () => {
    let document = connect(withTables("customers", "orders"), "manyToMany");
    document = commands.addColumn(document, "relationship", { id: "note", name: "note" });
    const [side] = table(document, "relationship").foreignKeys;
    expect(() => commands.setCardinality(document, "relationship", side!.id, "oneToMany", "x")).toThrow(
      commands.SchemaCommandError,
    );
  });
});

describe("columns", () => {
  it("pass type changes on to the foreign keys that reference them", () => {
    let document = connect(withTables("customers", "orders"), "oneToMany");
    const id = column(document, "customers", "id").id;
    document = commands.updateColumn(document, "customers", id, { type: createColumnType("uuid") });
    expect(column(document, "orders", "customer_id").type).toEqual({ name: "uuid" });
    expect(column(document, "customers", "id").autoIncrement).toBe(false);
  });

  it("refuse a type change on a foreign key column", () => {
    const document = connect(withTables("customers", "orders"), "oneToMany");
    const id = column(document, "orders", "customer_id").id;
    expect(() => commands.updateColumn(document, "orders", id, { type: createColumnType("text") })).toThrow(
      commands.SchemaCommandError,
    );
  });

  it("drop defaults that no longer fit the type", () => {
    let document = commands.addColumn(withTables("orders"), "orders", { id: "c", name: "placed_at" });
    document = commands.updateColumn(document, "orders", "c", { type: createColumnType("timestamp") });
    document = commands.updateColumn(document, "orders", "c", { default: { kind: "now" } });
    document = commands.updateColumn(document, "orders", "c", { type: createColumnType("integer") });
    expect(column(document, "orders", "placed_at").default).toBeNull();
  });

  it("refuse references that would form a loop of types", () => {
    let document = withTables("a", "b");
    const [a, b] = [column(document, "a", "id").id, column(document, "b", "id").id];
    document = commands.referenceColumn(document, "a", a, { id: "k1", tableId: "b", columnId: b });
    expect(() => commands.referenceColumn(document, "b", b, { id: "k2", tableId: "a", columnId: a })).toThrow(
      commands.SchemaCommandError,
    );
  });

  it("move up and down without leaving the table", () => {
    let document = commands.addColumn(withTables("orders"), "orders", { id: "c", name: "status" });
    document = commands.moveColumn(document, "orders", "c", -1);
    document = commands.moveColumn(document, "orders", "c", -1);
    expect(table(document, "orders").columns.map(({ name }) => name)).toEqual(["status", "id"]);
  });
});

describe("any sequence of edits", () => {
  const edit = fc.record({
    kind: fc.constantFrom(
      "table",
      "column",
      "connect",
      "type",
      "key",
      "unique",
      "dropColumn",
      "dropTable",
      "cardinality",
      "reference",
    ),
    a: fc.nat(),
    b: fc.nat(),
    c: fc.nat(),
  });
  type Edit = typeof edit extends fc.Arbitrary<infer T> ? T : never;
  const CARDINALITIES = ["oneToOne", "oneToMany", "manyToMany"] as const;

  function pick<T>(items: readonly T[], index: number): T | undefined {
    return items[index % Math.max(1, items.length)];
  }

  function run(document: SchemaDocument, { kind, a, b, c }: Edit): SchemaDocument {
    const id = commands.createId();
    const first = pick(document.tables, a);
    if (kind === "table" || !first)
      return commands.addTable(document, { id, name: "table", position: ORIGIN });
    const firstColumn = pick(first.columns, b);
    const key = pick(first.foreignKeys, b);
    const cardinality = pick(CARDINALITIES, c) ?? "oneToMany";
    if (kind === "column") return commands.addColumn(document, first.id, { id, name: "column" });
    if (kind === "dropTable") return commands.removeTables(document, [first.id]);
    if (kind === "cardinality") {
      return key ? commands.setCardinality(document, first.id, key.id, cardinality, id) : document;
    }
    const second = pick(document.tables, c);
    if (kind === "connect" && second) {
      return commands.connectTables(document, {
        id,
        parentTableId: first.id,
        childTableId: second.id,
        cardinality: pick(CARDINALITIES, b) ?? "oneToMany",
      });
    }
    if (!firstColumn) return document;
    if (kind === "reference") {
      const target = pick(second?.columns ?? [], a);
      return second && target
        ? commands.referenceColumn(document, first.id, firstColumn.id, {
            id,
            tableId: second.id,
            columnId: target.id,
          })
        : document;
    }
    if (kind === "type") {
      const type = createColumnType(pick(COLUMN_TYPE_NAMES, c) ?? "text");
      return commands.updateColumn(document, first.id, firstColumn.id, { type });
    }
    if (kind === "key") return commands.setPrimaryKey(document, first.id, c % 2 ? [firstColumn.id] : []);
    if (kind === "unique") return commands.setColumnUnique(document, first.id, firstColumn.id, c % 2 === 0);
    return commands.removeColumn(document, first.id, firstColumn.id);
  }

  it("leaves a loadable document whose foreign key types always match", async () => {
    await fc.assert(
      fc.property(fc.array(edit, { maxLength: 40 }), (edits) => {
        const document = edits.reduce((current, next) => {
          try {
            return run(current, next);
          } catch (error) {
            if (error instanceof commands.SchemaCommandError) return current;
            throw error;
          }
        }, EMPTY_DOCUMENT);
        expect(documentSchema.safeParse(document).error).toBeUndefined();
        expect(validateSchema(document).map(({ code }) => code)).not.toContain("foreignKeyTypeMismatch");
      }),
      { numRuns: 300 },
    );
  });
});
