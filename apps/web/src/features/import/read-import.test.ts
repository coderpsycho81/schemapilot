import {
  addTable,
  connectTables,
  createProject,
  documentSchema,
  EMPTY_DOCUMENT,
  setColumnUnique,
} from "@schemapilot/schema-core";
import { generateSql } from "@schemapilot/sql-engine";
import { describe, expect, it } from "vitest";
import { decodeText, projectNameOf, readImport, withFreeNames, withNewIds } from "./read-import";

let design = addTable(EMPTY_DOCUMENT, { id: "a", name: "users", position: { x: 0, y: 0 } });
design = addTable(design, { id: "b", name: "posts", position: { x: 400, y: 0 } });
design = connectTables(design, { id: "k", parentTableId: "a", childTableId: "b", cardinality: "oneToMany" });
design = connectTables(design, { id: "j", parentTableId: "a", childTableId: "b", cardinality: "manyToMany" });
const [firstColumn] = design.tables[0]?.columns ?? [];
if (firstColumn) design = setColumnUnique(design, "a", firstColumn.id, true);

describe("readImport", () => {
  it("recognizes project files and SQL", () => {
    const project = { ...createProject("Blog"), document: design };
    const text = JSON.stringify(project);
    expect(readImport({ fileName: "a.json", text })).toEqual({ kind: "project", project });
    expect(readImport({ fileName: null, text: "PRAGMA x;" })).toMatchObject({
      kind: "sql",
      dialect: "sqlite",
    });
  });

  it.each([
    ["", "empty"],
    ["  \n", "empty"],
    ["{", "notProject"],
    ['{"tables": []}', "notProject"],
    ["[]", "notProject"],
  ])("rejects %j", (text, error) => {
    expect(readImport({ fileName: "a.json", text })).toEqual({ kind: "error", error });
  });

  it("reads files that Windows tools save as UTF-16", () => {
    const text = "\uFEFFCREATE TABLE ığü";
    const bytes = new Uint8Array(
      new Uint16Array([...text].map((character) => character.charCodeAt(0))).buffer,
    );
    expect(decodeText(bytes.buffer)).toBe(text.slice(1));
    expect(decodeText(new TextEncoder().encode("ığü").buffer)).toBe("ığü");
  });

  it("names projects after their file", () => {
    expect(projectNameOf("shop.dump.sql")).toBe("shop.dump");
    expect(projectNameOf(".sql")).toBe(".sql");
  });
});

describe("copies of a design", () => {
  it("get new ids and stay complete", () => {
    const copy = withNewIds(design);
    expect(documentSchema.safeParse(copy).error).toBeUndefined();
    expect(generateSql(copy, "postgresql")).toEqual(generateSql(design, "postgresql"));
    expect(Object.values(copy.layout)).toEqual(Object.values(design.layout));
    const ids = JSON.stringify(design).match(/"id":"[^"]+"/g) ?? [];
    for (const id of ids) expect(JSON.stringify(copy)).not.toContain(id);
  });

  it("get free names", () => {
    const names = withFreeNames(design, ["Users", "users_2"]).tables.map(({ name }) => name);
    expect(names).toEqual(["users_3", "posts", "user_posts"]);
  });
});
