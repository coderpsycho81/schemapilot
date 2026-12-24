"use client";

import { findTable, type ForeignKey, type Table } from "@schemapilot/schema-core";
import { EdgeLabelRenderer, useInternalNode, type Edge, type EdgeProps } from "@xyflow/react";
import { memo } from "react";
import { cn } from "@/lib/utils";
import { useEditor } from "../editor-context";
import { routeRelationship } from "./relationship-route";
import { activeRelationshipId } from "./use-active-relationship";

export type RelationshipEdgeType = Edge<{ laneOffset: number }, "relationship">;

const HIT_AREA_WIDTH = 20;
const CARDINALITY_SYMBOLS = { oneToOne: "1:1", oneToMany: "1:N" } as const;

/** Lines run from the referenced table (source) to the table that holds the foreign key (target). */
export const RelationshipEdge = memo(function RelationshipEdge({
  id,
  source,
  target,
  data,
}: EdgeProps<RelationshipEdgeType>) {
  const parent = useEditor((state) => findTable(state.document, source));
  const child = useEditor((state) => findTable(state.document, target));
  const foreignKey = child?.foreignKeys.find((key) => key.id === id);
  if (!parent || !child || !foreignKey) return null;
  return (
    <RelationshipLine
      parent={parent}
      child={child}
      foreignKey={foreignKey}
      laneOffset={data?.laneOffset ?? 0}
    />
  );
});

function RelationshipLine({
  parent,
  child,
  foreignKey,
  laneOffset,
}: {
  parent: Table;
  child: Table;
  foreignKey: ForeignKey;
  laneOffset: number;
}) {
  const isActive = useEditor((state) => activeRelationshipId(state) === foreignKey.id);
  const parentPosition = useInternalNode(parent.id)?.internals.positionAbsolute;
  const childPosition = useInternalNode(child.id)?.internals.positionAbsolute;
  if (!parentPosition || !childPosition) return null;

  const route = routeRelationship(
    { table: parent, position: parentPosition },
    { table: child, position: childPosition },
    foreignKey,
    laneOffset,
  );
  if (!route) return null;
  const { line, ends, labelX, labelY, cardinality } = route;

  return (
    <>
      <path
        d={line + ends}
        fill="none"
        strokeWidth={isActive ? 2 : 1.5}
        className={cn("transition-colors", isActive ? "stroke-primary" : "stroke-route")}
      />
      <path d={line} fill="none" stroke="transparent" strokeWidth={HIT_AREA_WIDTH} />
      {isActive && (
        <EdgeLabelRenderer>
          <span
            aria-hidden
            style={{ transform: `translate(-50%, -50%) translate(${labelX}px, ${labelY}px)` }}
            className="pointer-events-none absolute z-10 rounded-md border border-primary bg-card px-1.5 font-mono text-xs"
          >
            {CARDINALITY_SYMBOLS[cardinality]}
          </span>
        </EdgeLabelRenderer>
      )}
    </>
  );
}
