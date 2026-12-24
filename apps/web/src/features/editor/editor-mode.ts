import type { ColumnTypeName } from "@schemapilot/schema-core";
import { createContext, use } from "react";
import { createStoredValue, useStoredValue } from "@/lib/stored-value";

export const EDITOR_MODES = ["beginner", "advanced"] as const;
export type EditorMode = (typeof EDITOR_MODES)[number];

/** Settings that beginner mode leaves out until a design uses them. */
export type AdvancedFeature =
  "allTypes" | "exactTypes" | "expressions" | "indexes" | "keyChanges" | "rules" | "uniqueCombinations";

/** Enough for most first designs. */
export const BEGINNER_TYPES: readonly ColumnTypeName[] = [
  "integer",
  "bigint",
  "decimal",
  "boolean",
  "varchar",
  "text",
  "date",
  "timestamp",
];

export const editorMode = createStoredValue<EditorMode>(
  "schemapilot.editor-mode",
  "beginner",
  (value) => EDITOR_MODES.find((mode) => mode === value) ?? null,
);

/** A lesson fixes what is visible: beginner mode plus the features it teaches. */
export const LessonFeaturesContext = createContext<readonly AdvancedFeature[] | null>(null);

export function useEditorMode() {
  const preferred = useStoredValue(editorMode);
  const lessonFeatures = use(LessonFeaturesContext);
  const mode = lessonFeatures ? "beginner" : preferred;
  return {
    mode,
    isLesson: lessonFeatures !== null,
    shows: (feature: AdvancedFeature) => mode === "advanced" || (lessonFeatures?.includes(feature) ?? false),
  };
}
