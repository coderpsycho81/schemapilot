import { useCallback } from "react";
import { useEditorStore } from "./editor-context";

/** Opens the dialog with the selected tables, in the order they were selected. */
export function useOpenRelationshipDialog(): () => void {
  const store = useEditorStore();

  return useCallback(() => {
    const { selection, openRelationshipDialog } = store.getState();
    const [parentTableId = null, childTableId = null] = selection.kind === "tables" ? selection.tableIds : [];
    openRelationshipDialog({ parentTableId, childTableId });
  }, [store]);
}
