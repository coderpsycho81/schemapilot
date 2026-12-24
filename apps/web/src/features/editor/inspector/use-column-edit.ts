import { updateColumn, type Column, type Table } from "@schemapilot/schema-core";
import { useEditorStore } from "../editor-context";

export interface ColumnProps {
  table: Table;
  column: Column;
}

/** Edits one column. Edits that share a group, such as typing in one field, undo together. */
export function useColumnEdit({ table, column }: ColumnProps) {
  const store = useEditorStore();
  return (changes: Partial<Omit<Column, "id">>, group?: string) =>
    store
      .getState()
      .edit(
        (document) => updateColumn(document, table.id, column.id, changes),
        group && `${group}:${column.id}`,
      );
}
