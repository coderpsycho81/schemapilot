import * as core from "@schemapilot/schema-core";
import * as fc from "fast-check";

const ORIGIN = { x: 0, y: 0 };

export function withTables(...names: string[]): core.SchemaDocument {
  return names.reduce(
    (document, name) => core.addTable(document, { id: name, name, position: ORIGIN }),
    core.EMPTY_DOCUMENT,
  );
}

export function addColumn(
  document: core.SchemaDocument,
  tableId: string,
  name: string,
  changes: Partial<Omit<core.Column, "id" | "name">> = {},
): core.SchemaDocument {
  const id = `${tableId}.${name}`;
  return core.updateColumn(core.addColumn(document, tableId, { id, name }), tableId, id, changes);
}

export function relate(
  document: core.SchemaDocument,
  parentTableId: string,
  childTableId: string,
  cardinality: core.Cardinality = "oneToMany",
): core.SchemaDocument {
  const id = `${parentTableId}>${childTableId}`;
  return core.connectTables(document, { id, parentTableId, childTableId, cardinality });
}

/** A small shop that uses every feature of the model at least once. */
export function createShop(): core.SchemaDocument {
  let shop = withTables("order", "customers", "products", "tags");
  shop = addColumn(shop, "customers", "email", { type: { name: "varchar", length: 255 } });
  shop = core.setColumnUnique(shop, "customers", "customers.email", true);
  shop = addColumn(shop, "customers", "first_name");
  shop = addColumn(shop, "customers", "last_name");
  shop = core.saveColumnSet(shop, "customers", "indexes", {
    id: "names",
    columnIds: ["customers.last_name", "customers.first_name"],
  });
  shop = core.saveColumnSet(shop, "customers", "uniques", {
    id: "person",
    columnIds: ["customers.first_name", "customers.email"],
  });
  shop = core.updateTable(shop, "customers", { description: "People who've bought something" });
  shop = addColumn(shop, "order", "status", {
    type: { name: "enum", values: ["new", "paid", "can't ship"] },
    default: { kind: "literal", value: "new" },
    description: "Set by the warehouse",
  });
  shop = addColumn(shop, "order", "placed_at", { type: { name: "timestamptz" }, default: { kind: "now" } });
  shop = addColumn(shop, "products", "price", { type: { name: "decimal", precision: 10, scale: 2 } });
  shop = addColumn(shop, "products", "active", {
    type: { name: "boolean" },
    default: { kind: "literal", value: "true" },
  });
  shop = addColumn(shop, "products", "Display Name", { nullable: true });
  shop = addColumn(shop, "products", "sku", { type: { name: "uuid" }, default: { kind: "uuid" } });
  shop = addColumn(shop, "products", "details", {
    type: { name: "json" },
    default: { kind: "literal", value: '{"color": "it\'s red"}' },
  });
  shop = core.saveCheck(shop, "products", { id: "price", expression: "price >= 0" });
  shop = relate(shop, "customers", "order");
  shop = core.updateForeignKey(shop, "order", "customers>order", { onDelete: "cascade" });
  shop = relate(shop, "products", "products");
  shop = core.updateForeignKey(shop, "products", "products>products", { onDelete: "setNull" });
  return relate(shop, "products", "tags", "manyToMany");
}

const LITERALS: Partial<Record<core.ColumnTypeName, string>> = {
  varchar: "it's a \\ back\\slash'",
  char: "x",
  text: 'line\nbreak \\\' ; -- "quoted" `ticks`',
  date: "2024-02-29",
  time: "23:59",
  timestamp: "2024-02-29 12:30",
  timestamptz: "2024-02-29T12:30:59",
  uuid: "123e4567-e89b-42d3-a456-426614174000",
  binary: "00ff",
  decimal: "-12.50",
  real: "1.5e3",
  json: '{"a": "it\'s \\\\ \\"b\\""}',
};
const ENUM: core.ColumnType = { name: "enum", values: ["one", "it's", "back\\slash", "ığüşöç"] };
const NAMES = [
  "select",
  "Mixed Case",
  'say "hi"',
  "tick`s",
  "ığdır",
  "user",
  "a",
  "order_items",
  "x".repeat(60),
];

const pick = fc.nat({ max: 1000 });
const step = fc.record({
  kind: fc.constantFrom(
    "table",
    "column",
    "column",
    "relate",
    "relate",
    "reference",
    "unique",
    "index",
    "key",
    "check",
    "describe",
  ),
  a: pick,
  b: pick,
  c: pick,
  flag: fc.boolean(),
});
type Step = typeof step extends fc.Arbitrary<infer T> ? T : never;

function at<T>(items: readonly T[], index: number): T | undefined {
  return items[index % items.length];
}

function randomColumn({ a, b, flag }: Step): Partial<Omit<core.Column, "id" | "name">> {
  const name = at(core.COLUMN_TYPE_NAMES, a) ?? "text";
  const type = name === "enum" ? ENUM : core.createColumnType(name);
  const kind = at([null, "literal", ...core.allowedDefaultKinds({ type })] as const, b);
  const literal = LITERALS[name] ?? core.initialDefaultLiteral(type);
  const value: core.ColumnDefault | null =
    kind === "literal" ? { kind, value: literal } : kind === "now" || kind === "uuid" ? { kind } : null;
  return { type, nullable: flag, default: value, description: flag ? "It's \\ a -- 'note'" : "" };
}

function applyStep(document: core.SchemaDocument, step: Step, index: number): core.SchemaDocument {
  const id = `id${index}`;
  const table = at(document.tables, step.a);
  if (step.kind === "table" || !table) {
    return core.addTable(document, { id, name: at(NAMES, step.b) ?? "t", position: ORIGIN });
  }
  const column = at(table.columns, step.b);
  const target = at(document.tables, step.b);
  switch (step.kind) {
    case "column": {
      const name = at(NAMES, step.c) ?? "c";
      return core.updateColumn(
        core.addColumn(document, table.id, { id, name }),
        table.id,
        id,
        randomColumn({ ...step, a: step.c }),
      );
    }
    case "relate": {
      if (!target || target.primaryKey.length === 0) return document;
      const cardinality = at(["oneToOne", "oneToMany", "manyToMany"] as const, step.c) ?? "oneToMany";
      if (cardinality === "manyToMany" && table.primaryKey.length === 0) return document;
      const related = core.connectTables(document, {
        id,
        parentTableId: target.id,
        childTableId: table.id,
        cardinality,
      });
      return cardinality !== "manyToMany" && step.flag
        ? core.updateForeignKey(related, table.id, id, { onDelete: "cascade" })
        : related;
    }
    case "reference": {
      const reference = at(core.referenceTargets(document), step.c);
      if (!column || !reference || core.foreignKeyOf(table, column.id)) return document;
      if (core.dependsOn(document, reference.table.id, reference.column.id, table.id, column.id))
        return document;
      return core.referenceColumn(document, table.id, column.id, {
        id,
        tableId: reference.table.id,
        columnId: reference.column.id,
      });
    }
    case "unique":
      return column ? core.setColumnUnique(document, table.id, column.id, step.flag) : document;
    case "index": {
      const columnIds = table.columns.slice(-2).map((item) => item.id);
      return core.saveColumnSet(document, table.id, step.flag ? "indexes" : "uniques", { id, columnIds });
    }
    case "key":
      return core.setPrimaryKey(
        document,
        table.id,
        table.columns.slice(0, 1 + (step.c % 2)).map((item) => item.id),
      );
    case "check":
      return core.saveCheck(document, table.id, { id, expression: "1 = 1 AND ';' <> '--'" });
    case "describe":
      return core.updateTable(document, table.id, { description: "Holds 'things' \\ and\nmore" });
  }
}

/** Schemas built by random edits, with awkward names, values and circular references. */
export const randomSchema = fc
  .array(step, { minLength: 3, maxLength: 25 })
  .map((steps) => steps.reduce(applyStep, core.EMPTY_DOCUMENT));
