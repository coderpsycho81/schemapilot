"use client";

import { findTable } from "@schemapilot/schema-core";
import { Trash2 } from "lucide-react";
import { useTranslations } from "use-intl";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/empty-state";
import { deleteSelection } from "../delete-selection";
import { useEditor, useEditorStore } from "../editor-context";
import { ModeNote } from "../mode-selector";
import { RelationshipEditor } from "./relationship-editor";
import { TableEditor } from "./table-editor";

export function Inspector() {
  return (
    <>
      <SelectionEditor />
      <ModeNote />
    </>
  );
}

function SelectionEditor() {
  const t = useTranslations();
  const store = useEditorStore();
  const document = useEditor((state) => state.document);
  const selection = useEditor((state) => state.selection);

  if (selection.kind === "tables" && selection.tableIds.length > 1) {
    return (
      <div className="grid gap-3 px-3">
        <p className="text-[13px]">{t("inspector.selectedTables", { count: selection.tableIds.length })}</p>
        <Button variant="danger" onClick={() => deleteSelection(store)}>
          <Trash2 aria-hidden />
          {t("inspector.deleteTables")}
        </Button>
      </div>
    );
  }

  const tableId = selection.kind === "tables" ? selection.tableIds[0] : undefined;
  const table = tableId && findTable(document, tableId);
  if (table) return <TableEditor key={table.id} table={table} />;

  if (selection.kind === "relationship") {
    const owner = findTable(document, selection.tableId);
    const foreignKey = owner?.foreignKeys.find((key) => key.id === selection.foreignKeyId);
    if (owner && foreignKey) return <RelationshipEditor table={owner} foreignKey={foreignKey} />;
  }

  return (
    <EmptyState
      title={t("editor.empty.inspector.title")}
      description={t("editor.empty.inspector.description")}
    />
  );
}
