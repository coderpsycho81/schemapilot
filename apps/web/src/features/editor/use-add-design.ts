import type { SchemaDocument } from "@schemapilot/schema-core";
import { useCallback } from "react";
import { addDesign } from "./add-design";
import { useEditorStore } from "./editor-context";

/** Adds reviewed tables to the design in one undo step, then selects and shows them. */
export function useAddDesign(): (design: SchemaDocument) => void {
  const store = useEditorStore();
  return useCallback(
    (design) => {
      const { edit, select, revealTable } = store.getState();
      edit((document) => addDesign(document, design));
      select({ kind: "tables", tableIds: design.tables.map((table) => table.id) });
      const [first] = design.tables;
      if (first) revealTable(first.id);
    },
    [store],
  );
}
