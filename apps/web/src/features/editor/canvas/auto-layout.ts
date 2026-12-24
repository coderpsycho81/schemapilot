import { Graph, layout } from "@dagrejs/dagre";
import type { Position, SchemaDocument } from "@schemapilot/schema-core";
import { GRID_SIZE, snapToGrid, tableHeight, TABLE_WIDTH } from "./geometry";

const RANK_GAP = 120;
const TABLE_GAP = 60;
const UNCONNECTED_PER_ROW = 4;

/** Arranges related tables from left to right, with unrelated tables in rows underneath. */
export function autoLayout(document: SchemaDocument): Record<string, Position> {
  const relations = document.tables.flatMap((table) =>
    table.foreignKeys
      .filter((key) => key.targetTableId !== table.id)
      .map((key) => ({ from: key.targetTableId, to: table.id })),
  );
  const relatedIds = new Set(relations.flatMap(({ from, to }) => [from, to]));
  const positions: Record<string, Position> = {};

  const graph = new Graph();
  graph.setGraph({ rankdir: "LR", ranksep: RANK_GAP, nodesep: TABLE_GAP });
  graph.setDefaultEdgeLabel(() => ({}));
  const related = document.tables.filter((table) => relatedIds.has(table.id));
  for (const table of related) graph.setNode(table.id, { width: TABLE_WIDTH, height: tableHeight(table) });
  for (const { from, to } of relations) graph.setEdge(from, to);
  layout(graph);

  let bottom = 0;
  for (const table of related) {
    const node = graph.node(table.id) as Position;
    const height = tableHeight(table);
    const position = { x: snapToGrid(node.x - TABLE_WIDTH / 2), y: snapToGrid(node.y - height / 2) };
    positions[table.id] = position;
    bottom = Math.max(bottom, position.y + height + TABLE_GAP);
  }

  const unrelated = document.tables.filter((table) => !relatedIds.has(table.id));
  for (let start = 0; start < unrelated.length; start += UNCONNECTED_PER_ROW) {
    const row = unrelated.slice(start, start + UNCONNECTED_PER_ROW);
    const y = Math.ceil(bottom / GRID_SIZE) * GRID_SIZE;
    row.forEach((table, index) => (positions[table.id] = { x: index * (TABLE_WIDTH + TABLE_GAP), y }));
    bottom = y + Math.max(...row.map(tableHeight)) + TABLE_GAP;
  }
  return positions;
}
