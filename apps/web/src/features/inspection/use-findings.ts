import { useMemo } from "react";
import { useSettledDocument } from "@/features/editor/use-settled-document";
import { useGeneratedSql } from "@/features/sql/use-generated-sql";
import { groupFindings, inspectOnce, type FindingGroup } from "./findings";

/** Follows the design without slowing down typing or dragging. */
export function useFindings(): FindingGroup[] {
  const document = useSettledDocument();
  const generated = useGeneratedSql();

  return useMemo(
    () => groupFindings(generated.status === "blocked" ? generated.issues : [], inspectOnce(document)),
    [document, generated],
  );
}

export function countPlaces(groups: readonly FindingGroup[]): { errors: number; advice: number } {
  const count = (isCounted: (group: FindingGroup) => boolean) =>
    groups.filter(isCounted).reduce((total, { places }) => total + places.length, 0);
  return {
    errors: count(({ severity }) => severity === "error"),
    advice: count(({ severity }) => severity !== "error"),
  };
}
