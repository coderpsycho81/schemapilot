import { findTable } from "@schemapilot/schema-core";
import { useShallow } from "zustand/react/shallow";
import type { EditorState } from "../editor-store";
import { useEditor } from "../editor-context";

export function activeRelationshipId({ hoveredRelationshipId, selection }: EditorState): string | null {
  return hoveredRelationshipId ?? (selection.kind === "relationship" ? selection.foreignKeyId : null);
}

/** The columns of a table that the active relationship joins, or null while none is active. */
export function useActiveColumnIds(tableId: string): string[] | null {
  return useEditor(
    useShallow((state) => {
      const activeId = activeRelationshipId(state);
      if (!activeId) return null;
      for (const owner of state.document.tables) {
        const key = owner.foreignKeys.find((candidate) => candidate.id === activeId);
        if (!key) continue;
        return key.columns.flatMap((pair) => [
          ...(owner.id === tableId ? [pair.columnId] : []),
          ...(findTable(state.document, key.targetTableId)?.id === tableId ? [pair.targetColumnId] : []),
        ]);
      }
      return null;
    }),
  );
}
