import type { Position, SchemaDocument, Table } from "@schemapilot/schema-core";

export const GRID_SIZE = 20;
export const TABLE_WIDTH = 240;
export const TABLE_HEADER_HEIGHT = 36;
export const COLUMN_ROW_HEIGHT = 28;
const TABLE_PADDING_BOTTOM = 4;
/** New tables start with a single key column. */
const NEW_TABLE_HEIGHT = TABLE_HEADER_HEIGHT + COLUMN_ROW_HEIGHT + TABLE_PADDING_BOTTOM;
const TABLES_PER_ROW = 4;
const TABLE_GAP = 80;

export function tableHeight(table: Table): number {
  return TABLE_HEADER_HEIGHT + COLUMN_ROW_HEIGHT * table.columns.length + TABLE_PADDING_BOTTOM;
}

export function columnCenterY(table: Table, columnId: string): number {
  const index = table.columns.findIndex((column) => column.id === columnId);
  return TABLE_HEADER_HEIGHT + COLUMN_ROW_HEIGHT * (index + 0.5);
}

export function snapToGrid(value: number): number {
  return Math.round(value / GRID_SIZE) * GRID_SIZE;
}

/** Finds a spot for a new table that does not cover an existing one, filling rows from the top left. */
export function findFreePosition(document: SchemaDocument): Position {
  const occupied = document.tables.map((table) => ({
    ...(document.layout[table.id] ?? { x: 0, y: 0 }),
    height: tableHeight(table),
  }));
  const originX = Math.min(...occupied.map(({ x }) => x), occupied.length > 0 ? Infinity : 0);
  const originY = Math.min(...occupied.map(({ y }) => y), occupied.length > 0 ? Infinity : 0);
  const rowStep = snapToGrid(NEW_TABLE_HEIGHT + TABLE_GAP);

  for (let slot = 0; ; slot += 1) {
    const x = snapToGrid(originX) + (slot % TABLES_PER_ROW) * (TABLE_WIDTH + TABLE_GAP);
    const y = snapToGrid(originY) + Math.floor(slot / TABLES_PER_ROW) * rowStep;
    const isFree = occupied.every(
      (table) =>
        x + TABLE_WIDTH + GRID_SIZE <= table.x ||
        table.x + TABLE_WIDTH + GRID_SIZE <= x ||
        y + NEW_TABLE_HEIGHT + GRID_SIZE <= table.y ||
        table.y + table.height + GRID_SIZE <= y,
    );
    if (isFree) return { x, y };
  }
}
