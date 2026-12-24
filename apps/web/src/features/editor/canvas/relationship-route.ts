import {
  foreignKeyCardinality,
  isForeignKeyOptional,
  type ForeignKey,
  type Position,
  type Table,
} from "@schemapilot/schema-core";
import { columnCenterY, TABLE_WIDTH } from "./geometry";
import { chooseSides, routeEnd, routeLine } from "./route-path";

/** Neighboring lines turn in separate lanes so that they do not merge into one. */
const LANE_OFFSETS = [0, 8, -8, 16, -16];

interface PlacedTable {
  table: Table;
  position: Position;
}

export interface RelationshipRoute {
  line: string;
  /** The marks that show how many rows can be on each side. */
  ends: string;
  labelX: number;
  labelY: number;
  cardinality: "oneToOne" | "oneToMany";
}

export function laneOffset(index: number): number {
  return LANE_OFFSETS[index % LANE_OFFSETS.length] ?? 0;
}

/** Finds the path from a referenced table to the table that holds the foreign key. */
export function routeRelationship(
  parent: PlacedTable,
  child: PlacedTable,
  foreignKey: ForeignKey,
  offset: number,
): RelationshipRoute | null {
  const [pair] = foreignKey.columns;
  if (!pair) return null;
  const [parentSide, childSide] = chooseSides(
    { left: parent.position.x, right: parent.position.x + TABLE_WIDTH },
    { left: child.position.x, right: child.position.x + TABLE_WIDTH },
  );
  const pointOf = ({ table, position }: PlacedTable, columnId: string, side: "left" | "right") => ({
    x: position.x + (side === "right" ? TABLE_WIDTH : 0),
    y: position.y + columnCenterY(table, columnId),
    side,
  });
  const start = pointOf(parent, pair.targetColumnId, parentSide);
  const end = pointOf(child, pair.columnId, childSide);
  const { path, labelX, labelY } = routeLine(start, end, offset);
  const cardinality = foreignKeyCardinality(child.table, foreignKey);
  const parentEnd = isForeignKeyOptional(child.table, foreignKey) ? "zeroOrOne" : "one";
  const childEnd = cardinality === "oneToOne" ? "zeroOrOne" : "many";
  return {
    line: path,
    ends: routeEnd(start, parentEnd) + routeEnd(end, childEnd),
    labelX,
    labelY,
    cardinality,
  };
}
