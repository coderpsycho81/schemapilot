import type { SchemaDocument } from "@schemapilot/schema-core";
import { autoLayout } from "./canvas/auto-layout";
import { snapToGrid, tableHeight } from "./canvas/geometry";

const GAP = 120;

/** Arranges the given tables below all others, which stay where they are. */
export function placeBelow(document: SchemaDocument, tableIds: readonly string[]): SchemaDocument {
  const isPlaced = (id: string) => tableIds.includes(id);
  const others = document.tables
    .filter(({ id }) => !isPlaced(id))
    .map((table) => ({ table, position: document.layout[table.id] ?? { x: 0, y: 0 } }));
  const left = others.length > 0 ? Math.min(...others.map(({ position }) => position.x)) : 0;
  const top =
    others.length > 0
      ? Math.max(...others.map(({ table, position }) => position.y + tableHeight(table))) + GAP
      : 0;

  const placed = document.tables
    .filter(({ id }) => isPlaced(id))
    .map((table) => ({
      ...table,
      foreignKeys: table.foreignKeys.filter((key) => isPlaced(key.targetTableId)),
    }));
  const positions = Object.entries(autoLayout({ tables: placed, layout: {} })).map(([id, { x, y }]) => [
    id,
    { x: snapToGrid(left + x), y: snapToGrid(top + y) },
  ]);
  return { ...document, layout: { ...document.layout, ...Object.fromEntries(positions) } };
}

/** Adds the tables of another design below the existing ones. */
export function addDesign(document: SchemaDocument, addition: SchemaDocument): SchemaDocument {
  const combined = {
    tables: [...document.tables, ...addition.tables],
    layout: { ...document.layout, ...addition.layout },
  };
  return placeBelow(
    combined,
    addition.tables.map(({ id }) => id),
  );
}
