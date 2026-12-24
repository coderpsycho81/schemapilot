import { useEffect } from "react";
import { deleteSelection } from "./delete-selection";
import { useEditorStore } from "./editor-context";
import { useAddTable } from "./use-add-table";
import { useOpenRelationshipDialog } from "./use-open-relationship-dialog";

const EDITABLE_SELECTOR = "input, textarea, select, [contenteditable=true]";
const OVERLAY_SELECTOR = "[role=dialog], [role=menu]";

export function useShortcuts(): void {
  const store = useEditorStore();
  const addTable = useAddTable();
  const openRelationshipDialog = useOpenRelationshipDialog();

  useEffect(() => {
    function runShortcut(event: KeyboardEvent): boolean {
      const { undo, redo } = store.getState();
      const hasCommandKey = event.ctrlKey || event.metaKey;
      const key = event.key.toLowerCase();
      if (hasCommandKey && !event.altKey) {
        if (key === "z") (event.shiftKey ? redo : undo)();
        else if (key === "y") redo();
        else return false;
        return true;
      }
      if (event.altKey && !hasCommandKey) {
        if (event.code === "KeyN") addTable();
        else if (event.code === "KeyR") openRelationshipDialog();
        else return false;
        return true;
      }
      if (event.key === "Delete" || event.key === "Backspace") {
        deleteSelection(store);
        return true;
      }
      return false;
    }

    function onKeyDown(event: KeyboardEvent) {
      const target = event.target instanceof Element ? event.target : null;
      if (target?.closest(EDITABLE_SELECTOR) || document.querySelector(OVERLAY_SELECTOR)) return;
      if (runShortcut(event)) event.preventDefault();
    }

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [addTable, openRelationshipDialog, store]);
}
