import { addTable, connectTables, EMPTY_DOCUMENT, type SchemaDocument } from "@schemapilot/schema-core";
import { describe, expect, it } from "vitest";
import { autoLayout } from "./auto-layout";
import { findFreePosition, tableHeight, TABLE_WIDTH } from "./geometry";
import { chooseSides, routeLine } from "./route-path";

function build(count: number): SchemaDocument {
  let document = EMPTY_DOCUMENT;
  for (let index = 0; index < count; index += 1) {
    const position = findFreePosition(document);
    document = addTable(document, { id: `t${index}`, name: `t${index}`, position });
  }
  return document;
}

function hasOverlap(document: SchemaDocument, layout = document.layout): boolean {
  const boxes = document.tables.map((table) => ({ ...layout[table.id]!, height: tableHeight(table) }));
  return boxes.some((a, index) =>
    boxes
      .slice(index + 1)
      .some(
        (b) =>
          a.x < b.x + TABLE_WIDTH && b.x < a.x + TABLE_WIDTH && a.y < b.y + b.height && b.y < a.y + a.height,
      ),
  );
}

describe("table placement", () => {
  it("never covers existing tables", () => {
    expect(hasOverlap(build(13))).toBe(false);
  });

  it("arranges related and unrelated tables without overlap", () => {
    let document = build(9);
    for (const childTableId of ["t1", "t2", "t3"]) {
      const id = `k${childTableId}`;
      document = connectTables(document, { id, parentTableId: "t0", childTableId, cardinality: "oneToMany" });
    }
    const layout = autoLayout(document);
    expect(Object.keys(layout)).toHaveLength(9);
    expect(hasOverlap(document, layout)).toBe(false);
    expect(layout.t0!.x).toBeLessThan(layout.t1!.x);
  });

  it("handles an empty design", () => {
    expect(autoLayout(EMPTY_DOCUMENT)).toEqual({});
  });
});

describe("relationship lines", () => {
  it("leave from the sides that face each other", () => {
    expect(chooseSides({ left: 0, right: 240 }, { left: 400, right: 640 })).toEqual(["right", "left"]);
    expect(chooseSides({ left: 400, right: 640 }, { left: 0, right: 240 })).toEqual(["left", "right"]);
  });

  it("loop around when tables are stacked", () => {
    expect(chooseSides({ left: 0, right: 240 }, { left: 20, right: 260 })).toEqual(["right", "right"]);
    const { path, labelX } = routeLine({ x: 240, y: 0, side: "right" }, { x: 260, y: 200, side: "right" });
    expect(labelX).toBeGreaterThan(260);
    expect(path).not.toContain("NaN");
  });

  it("stay straight between level points", () => {
    expect(routeLine({ x: 0, y: 5, side: "right" }, { x: 100, y: 5, side: "left" }).path).toBe(
      "M0 5H50V5H100",
    );
  });
});
