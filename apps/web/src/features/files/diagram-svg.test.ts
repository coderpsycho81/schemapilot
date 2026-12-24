import { addTable, connectTables, EMPTY_DOCUMENT, updateTable } from "@schemapilot/schema-core";
import { describe, expect, it } from "vitest";
import { drawDiagram, type DiagramPalette } from "./diagram-svg";

const palette: DiagramPalette = {
  background: "#fff",
  foreground: "#000",
  "muted-foreground": "#555",
  border: "#ccc",
  route: "#888",
  key: "#a60",
};

describe("drawDiagram", () => {
  let design = addTable(EMPTY_DOCUMENT, { id: "a", name: "çiçek_ığüşöÇİ", position: { x: -100, y: 40 } });
  design = addTable(design, { id: "b", name: "orders", position: { x: 400, y: 0 } });
  design = connectTables(design, {
    id: "k",
    parentTableId: "a",
    childTableId: "b",
    cardinality: "oneToMany",
  });

  it("fits all tables with a margin", () => {
    const { svg, width, height } = drawDiagram(design, "Shop", palette);
    expect({ width, height }).toEqual({ width: 860, height: 228 });
    expect(svg).toContain('viewBox="-160 -60 860 228"');
    expect(svg).toContain(">çiçek_ığüşöÇİ</text>");
    expect(svg.match(/<path [^>]*stroke-width/g)).toHaveLength(1);
  });

  it("cannot be broken by names", () => {
    const name = `<script>"&'\u0001`;
    const { svg } = drawDiagram(updateTable(design, "b", { name }), `</title>${name}`, palette);
    expect(svg).toContain("&lt;script&gt;&quot;&amp;' </text>");
    expect(svg).not.toContain("<script");
    expect(svg).not.toContain("\u0001");
  });

  it("shortens names that do not fit", () => {
    const { svg } = drawDiagram(updateTable(design, "b", { name: "n".repeat(60) }), "", palette);
    expect(svg).toMatch(/>n{26}…<\/text>/);
  });
});
