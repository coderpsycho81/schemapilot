import type { ComponentType } from "react";
import type { VisualId } from "../lessons/lesson";
import { CardinalityVisual, SqlLinesVisual, TypesVisual } from "./concept-visuals";
import { IndexVisual } from "./index-visual";
import { AnatomyVisual, LinkedRowsVisual, OneListVisual, SameNameVisual } from "./table-visuals";

const VISUALS: Record<VisualId, ComponentType> = {
  anatomy: AnatomyVisual,
  cardinality: CardinalityVisual,
  index: IndexVisual,
  linkedRows: LinkedRowsVisual,
  oneList: OneListVisual,
  sameName: SameNameVisual,
  sqlLines: SqlLinesVisual,
  types: TypesVisual,
};

/** A small interactive picture of the idea that a step explains. */
export function Visual({ id }: { id: VisualId }) {
  const Component = VISUALS[id];
  return <Component />;
}
