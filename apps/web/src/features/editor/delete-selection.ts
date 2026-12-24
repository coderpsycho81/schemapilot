import { findTable, isBareJunction, removeForeignKey, removeTables } from "@schemapilot/schema-core";
import type { EditorStore } from "./editor-store";

/** Deleting a many-to-many relationship also removes its junction table, unless it holds other data. */
export function deleteSelection(store: EditorStore): void {
  const { selection, edit } = store.getState();
  if (selection.kind === "tables") edit((document) => removeTables(document, selection.tableIds));
  if (selection.kind === "relationship") {
    edit((document) => {
      const owner = findTable(document, selection.tableId);
      return owner && isBareJunction(owner)
        ? removeTables(document, [owner.id])
        : removeForeignKey(document, selection.tableId, selection.foreignKeyId);
    });
  }
}
