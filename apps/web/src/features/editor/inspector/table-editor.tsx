"use client";

import {
  addColumn,
  createId,
  findTable,
  removeTables,
  updateTable,
  type ForeignKey,
  type Table,
} from "@schemapilot/schema-core";
import { ArrowRight, KeyRound, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { useTranslations } from "use-intl";
import { IconButton } from "@/components/icon-button";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/field";
import { useEditor, useEditorStore } from "../editor-context";
import { useEditorMode } from "../editor-mode";
import { Explain } from "../explain";
import { Checks } from "./checks";
import { ColumnEditor } from "./column-editor";
import { ColumnSets } from "./column-sets";
import { InspectorSection } from "./inspector-section";
import { IssueList } from "./issue-list";

export function TableEditor({ table }: { table: Table }) {
  const t = useTranslations("inspector");
  const editor = useTranslations("editor");
  const store = useEditorStore();
  const { mode, shows } = useEditorMode();
  const [newColumnId, setNewColumnId] = useState<string | null>(null);

  function update(changes: Partial<Pick<Table, "name" | "description">>, field: string) {
    store
      .getState()
      .edit((document) => updateTable(document, table.id, changes), `table-${field}:${table.id}`);
  }

  function appendColumn() {
    const id = createId();
    store.getState().edit((document) => addColumn(document, table.id, { id, name: editor("newColumnName") }));
    setNewColumnId(id);
  }

  return (
    <>
      <div className="grid gap-3 px-3 pb-3">
        <IssueList table={table} />
        <Field label={t("tableName")} help={<Explain term="table" />}>
          {(id) => (
            <Input
              id={id}
              data-guide="table-name"
              value={table.name}
              onChange={({ target }) => update({ name: target.value }, "name")}
              onBlur={() => store.getState().endEditGroup()}
              className="font-mono"
            />
          )}
        </Field>
        <Field label={t("description")}>
          {(id) => (
            <Input
              id={id}
              spellCheck
              value={table.description}
              onChange={({ target }) => update({ description: target.value }, "description")}
              onBlur={() => store.getState().endEditGroup()}
            />
          )}
        </Field>
      </div>
      <InspectorSection
        title={t("columns")}
        help={<Explain term="column" />}
        action={
          <IconButton label={t("addColumn")} onClick={appendColumn}>
            <Plus aria-hidden />
          </IconButton>
        }
      >
        {mode === "beginner" && (
          <p className="flex items-center gap-1 text-xs text-muted-foreground">
            <KeyRound aria-hidden className="size-3.5 text-key" />
            {t("keyLegend")}
            <Explain term="primaryKey" />
          </p>
        )}
        <ul className="-mx-2 grid gap-0.5">
          {table.columns.map((column) => (
            <ColumnEditor
              key={column.id}
              table={table}
              column={column}
              autoFocus={column.id === newColumnId}
            />
          ))}
        </ul>
        <Button variant="outline" data-guide="add-column" className="mt-2 w-full" onClick={appendColumn}>
          <Plus aria-hidden />
          {t("addColumn")}
        </Button>
      </InspectorSection>
      <TableRelationships table={table} />
      {(shows("indexes") || table.indexes.length > 0) && <ColumnSets table={table} kind="indexes" />}
      {(shows("uniqueCombinations") || table.uniques.some((set) => set.columnIds.length > 1)) && (
        <ColumnSets table={table} kind="uniques" />
      )}
      {(shows("rules") || table.checks.length > 0) && <Checks table={table} />}
      <div className="border-t p-3">
        <Button
          variant="danger"
          className="w-full"
          onClick={() => store.getState().edit((document) => removeTables(document, [table.id]))}
        >
          <Trash2 aria-hidden />
          {t("deleteTable")}
        </Button>
      </div>
    </>
  );
}

function TableRelationships({ table }: { table: Table }) {
  const t = useTranslations("inspector");
  const editor = useTranslations("editor");
  const store = useEditorStore();
  const document = useEditor((state) => state.document);
  const relationships = document.tables.flatMap((owner) =>
    owner.foreignKeys
      .filter((key) => owner.id === table.id || key.targetTableId === table.id)
      .map((key): { owner: Table; key: ForeignKey } => ({ owner, key })),
  );

  return (
    <InspectorSection
      title={t("relationships")}
      help={<Explain term="relationship" />}
      action={
        <IconButton
          label={editor("addRelationship")}
          onClick={() =>
            store.getState().openRelationshipDialog({ parentTableId: table.id, childTableId: null })
          }
        >
          <Plus aria-hidden />
        </IconButton>
      }
    >
      {relationships.length === 0 && <p className="text-xs text-muted-foreground">{t("noRelationships")}</p>}
      <ul className="-mx-2">
        {relationships.map(({ owner, key }) => (
          <li key={key.id}>
            <Button
              variant="ghost"
              className="w-full justify-start font-mono text-xs font-normal"
              onMouseEnter={() => store.getState().hoverRelationship(key.id)}
              onMouseLeave={() => store.getState().hoverRelationship(null)}
              onClick={() =>
                store.getState().select({ kind: "relationship", tableId: owner.id, foreignKeyId: key.id })
              }
            >
              <span className="truncate">{findTable(document, key.targetTableId)?.name}</span>
              <ArrowRight aria-hidden className="text-route" />
              <span className="truncate">{owner.name}</span>
            </Button>
          </li>
        ))}
      </ul>
    </InspectorSection>
  );
}
