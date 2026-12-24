import { describe, expect, it } from "vitest";
import example from "../../../tests/fixtures/schema-proposal.json";
import {
  buildProposal,
  COLUMN_TYPE_NAMES,
  foreignKeyCardinality,
  junctionSides,
  parseProposal,
  validateSchema,
} from ".";

const column = (name: string, settings = {}) => ({
  name,
  type: "varchar",
  length: null,
  precision: null,
  scale: null,
  values: null,
  nullable: false,
  unique: false,
  description: "",
  ...settings,
});

const shop = {
  summary: "A shop",
  tables: [
    {
      name: "customers",
      description: "People who buy",
      columns: [column("id"), column("email", { unique: true, length: 320 })],
    },
    {
      name: "orders",
      description: "",
      columns: [
        column("customer_id"),
        column("total", { type: "decimal", precision: 12, scale: 2 }),
        column("status", { type: "enum", values: ["new", "paid"] }),
      ],
    },
    {
      name: "products",
      description: "",
      columns: [column("price", { type: "decimal", precision: 2, scale: 9 })],
    },
  ],
  relationships: [
    { parent: "customers", child: "orders", cardinality: "oneToMany" },
    { parent: "orders", child: "products", cardinality: "manyToMany" },
  ],
  decisions: ["Orders keep their total."],
};

function build(value: unknown, takenNames: string[] = []) {
  const proposal = parseProposal(value);
  if (!proposal) throw new Error("The proposal is not valid");
  return buildProposal(proposal, takenNames);
}

describe("parseProposal", () => {
  it("rejects data that does not describe a consistent design", () => {
    const relationship = { parent: "customers", child: "missing", cardinality: "oneToMany" };
    for (const value of [
      null,
      { ...shop, tables: [] },
      { ...shop, relationships: [relationship] },
      { ...shop, tables: [...shop.tables, { name: "Orders", description: "", columns: [] }] },
      { ...shop, tables: [{ name: "a", description: "", columns: [column("b", { type: "money" })] }] },
    ]) {
      expect(parseProposal(value)).toBeNull();
    }
  });
});

describe("buildProposal", () => {
  it("creates tables, types and relationships as the editor would", () => {
    const document = build(shop);
    expect(validateSchema(document)).toEqual([]);
    expect(document.tables.map(({ name }) => name)).toEqual([
      "customers",
      "orders",
      "products",
      "order_products",
    ]);

    const [customers, orders, , junction] = document.tables;
    expect(customers?.columns.map(({ name }) => name)).toEqual(["id", "email"]);
    expect(customers?.uniques).toHaveLength(1);
    expect(orders?.columns.map(({ name }) => name)).toEqual(["id", "total", "status", "customer_id"]);
    expect(orders?.columns[1]?.type).toEqual({ name: "decimal", precision: 12, scale: 2 });
    expect(orders?.columns[2]?.type).toEqual({ name: "enum", values: ["new", "paid"] });
    expect(orders && orders.foreignKeys[0] && foreignKeyCardinality(orders, orders.foreignKeys[0])).toBe(
      "oneToMany",
    );
    expect(junction && junctionSides(junction)).not.toBeNull();
  });

  it("uses the usual settings when type settings make no sense", () => {
    expect(build(shop).tables[2]?.columns[1]?.type).toEqual({ name: "decimal", precision: 10, scale: 2 });
  });

  it("avoids names that the design already uses", () => {
    const names = build(shop, ["Orders", "order_products"]).tables.map(({ name }) => name);
    expect(names).toEqual(["customers", "orders_2", "products", "orders_2_products"]);
    expect(build(shop, ["order_products"]).tables[3]?.name).toBe("order_products_2");
  });

  it("connects a table to itself", () => {
    const document = build({
      ...shop,
      tables: [{ name: "employees", description: "", columns: [column("parent_id")] }],
      relationships: [{ parent: "employees", child: "employees", cardinality: "oneToMany" }],
    });
    expect(document.tables[0]?.columns.map(({ name }) => name)).toEqual(["id", "parent_id"]);
    expect(validateSchema(document)).toEqual([]);
  });
});

it("reads the example shared with the assistant service, which uses every type", () => {
  const proposal = parseProposal(example);
  expect(proposal).toEqual(example);
  const types = new Set(proposal?.tables.flatMap((table) => table.columns.map(({ type }) => type)));
  expect(types).toEqual(new Set(COLUMN_TYPE_NAMES));
});
