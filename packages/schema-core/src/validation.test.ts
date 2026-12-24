import { describe, expect, it } from "vitest";
import * as commands from "./commands";
import { EMPTY_DOCUMENT } from "./model";
import { singularize } from "./names";
import { createProject, parseProject } from "./project";
import { validateSchema } from "./validation";

const position = { x: 0, y: 0 };
const base = commands.connectTables(
  commands.addTable(commands.addTable(EMPTY_DOCUMENT, { id: "users", name: "users", position }), {
    id: "posts",
    name: "posts",
    position,
  }),
  { id: "author", parentTableId: "users", childTableId: "posts", cardinality: "oneToMany" },
);

function codes(document: typeof base) {
  return validateSchema(document).map(({ code }) => code);
}

describe("validateSchema", () => {
  it("accepts a well-formed schema", () => {
    expect(codes(base)).toEqual([]);
  });

  it("reports missing, long and duplicate names", () => {
    expect(codes(commands.updateTable(base, "users", { name: " " }))).toEqual(["tableNameMissing"]);
    expect(codes(commands.updateTable(base, "users", { name: "ş".repeat(32) }))).toEqual([
      "tableNameTooLong",
    ]);
    expect(codes(commands.updateTable(base, "users", { name: "Posts" }))).toEqual([
      "tableNameDuplicate",
      "tableNameDuplicate",
    ]);
  });

  it("reports a foreign key whose target is no longer unique", () => {
    expect(codes(commands.setPrimaryKey(base, "users", []))).toEqual(["foreignKeyTargetNotUnique"]);
  });

  it("reports SET NULL on a column that cannot be null", () => {
    expect(codes(commands.updateForeignKey(base, "posts", "author", { onDelete: "setNull" }))).toEqual([
      "setNullOnRequiredColumn",
    ]);
  });
});

describe("parseProject", () => {
  const project = { ...createProject("Blog"), document: base };

  it("accepts a saved project", () => {
    expect(parseProject(JSON.parse(JSON.stringify(project)))).toEqual(project);
  });

  it("rejects dangling references and unknown versions", () => {
    const [users, ...others] = base.tables;
    expect(parseProject({ ...project, document: { ...base, tables: others } })).toBeNull();
    expect(
      parseProject({ ...project, document: { ...base, tables: [users, ...others], layout: {} } }),
    ).toBeNull();
    expect(parseProject({ ...project, formatVersion: 99 })).toBeNull();
  });
});

describe("singularize", () => {
  it.each([
    ["customers", "customer"],
    ["categories", "category"],
    ["addresses", "address"],
    ["status", "status"],
    ["siparisler", "siparisler"],
  ])("turns %s into %s", (plural, singular) => {
    expect(singularize(plural)).toBe(singular);
  });
});

describe("column details", () => {
  const column = { id: "status", name: "status" };
  const withStatus = commands.addColumn(base, "posts", column);
  const update = (changes: Parameters<typeof commands.updateColumn>[3]) =>
    codes(commands.updateColumn(withStatus, "posts", column.id, changes));

  it("reports unusable enum values", () => {
    expect(update({ type: { name: "enum", values: [] } })).toEqual(["enumWithoutValues"]);
    expect(update({ type: { name: "enum", values: ["a", " "] } })).toEqual(["enumValueInvalid"]);
    expect(update({ type: { name: "enum", values: ["a", "A"] } })).toEqual(["enumValueDuplicate"]);
  });

  it("reports unusable exact types, defaults and rules", () => {
    expect(update({ nativeTypes: { mysql: "text; DROP" } })).toEqual(["nativeTypeInvalid"]);
    expect(update({ type: { name: "integer" }, default: { kind: "literal", value: "x" } })).toEqual([
      "defaultInvalid",
    ]);
    expect(update({ default: { kind: "expression", sql: "1)" } })).toEqual(["defaultExpressionInvalid"]);
    expect(codes(commands.saveCheck(base, "posts", { id: "check", expression: "" }))).toEqual([
      "checkInvalid",
    ]);
  });
});

describe("projects saved by version 1", () => {
  it("are brought up to date", () => {
    const project = { ...createProject("Blog"), document: base };
    const old = JSON.parse(
      JSON.stringify({ ...project, formatVersion: 1 }, (key, value: unknown) =>
        ["dialect", "checks", "nativeTypes"].includes(key) ? undefined : value,
      ),
    ) as unknown;
    expect(parseProject(old)).toEqual(project);
  });
});
