"use client";

import {
  connectTables,
  createId,
  findTable,
  junctionSides,
  type Cardinality,
  type RelationshipRequest,
  type SchemaDocument,
} from "@schemapilot/schema-core";
import { useState } from "react";
import { useFormatter, useTranslations } from "use-intl";
import { Button } from "@/components/ui/button";
import { Dialog, DialogActions } from "@/components/ui/dialog";
import { Field, Select } from "@/components/ui/field";
import { CardinalityOptions } from "./cardinality-options";
import { useEditor, useEditorStore } from "./editor-context";
import type { RelationshipDraft } from "./editor-store";

export function RelationshipDialog() {
  const t = useTranslations("relationship");
  const draft = useEditor((state) => state.relationshipDraft);
  const close = useEditor((state) => state.closeRelationshipDialog);

  return (
    <Dialog open={draft !== null} onClose={close} title={t("title")} description={t("description")}>
      {draft && <RelationshipForm draft={draft} />}
    </Dialog>
  );
}

function RelationshipForm({ draft }: { draft: RelationshipDraft }) {
  const t = useTranslations("relationship");
  const common = useTranslations("common");
  const store = useEditorStore();
  const document = useEditor((state) => state.document);
  const [id] = useState(createId);
  const [parentTableId, setParentTableId] = useState(draft.parentTableId ?? "");
  const [childTableId, setChildTableId] = useState(draft.childTableId ?? "");
  const [cardinality, setCardinality] = useState<Cardinality>("oneToMany");
  const parent = findTable(document, parentTableId);
  const child = findTable(document, childTableId);
  const sides = cardinality === "manyToMany" ? [parent, child] : [parent];
  const withoutKey = sides.find((table) => table?.primaryKey.length === 0);
  const request: RelationshipRequest | null =
    parent && child && !withoutKey ? { id, parentTableId, childTableId, cardinality } : null;

  function create() {
    if (!request) return;
    const { edit, select, closeRelationshipDialog } = store.getState();
    edit((current) => connectTables(current, request));
    const junction = findTable(store.getState().document, id);
    const [firstSide] = (junction && junctionSides(junction)) ?? [];
    select(
      firstSide
        ? { kind: "relationship", tableId: id, foreignKeyId: firstSide.id }
        : { kind: "relationship", tableId: childTableId, foreignKeyId: id },
    );
    closeRelationshipDialog();
  }

  function tableField(label: string, value: string, onChange: (tableId: string) => void) {
    return (
      <Field label={label}>
        {(fieldId) => (
          <Select id={fieldId} value={value} onChange={(event) => onChange(event.target.value)}>
            <option value="" disabled>
              {t("choose")}
            </option>
            {document.tables.map((table) => (
              <option key={table.id} value={table.id}>
                {table.name}
              </option>
            ))}
          </Select>
        )}
      </Field>
    );
  }

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        create();
      }}
      className="grid gap-4"
    >
      <div className="grid grid-cols-2 gap-3">
        {tableField(t("parent"), parentTableId, setParentTableId)}
        {tableField(t("child"), childTableId, setChildTableId)}
      </div>
      <CardinalityOptions
        legend={t("cardinality")}
        value={cardinality}
        parentName={parent?.name ?? t("parent")}
        childName={child?.name ?? t("child")}
        onChange={setCardinality}
      />
      <p aria-live="polite" className="min-h-5 text-[13px] break-words">
        {document.tables.length === 0 && t("needTables")}
        {withoutKey && t("missingKey", { table: withoutKey.name })}
        {request && <RelationshipPreview document={document} request={request} />}
      </p>
      <DialogActions>
        <Button variant="outline" onClick={() => store.getState().closeRelationshipDialog()}>
          {common("cancel")}
        </Button>
        <Button type="submit" disabled={!request}>
          {t("create")}
        </Button>
      </DialogActions>
    </form>
  );
}

function RelationshipPreview({
  document,
  request,
}: {
  document: SchemaDocument;
  request: RelationshipRequest;
}) {
  const t = useTranslations("relationship");
  const format = useFormatter();
  const result = connectTables(document, request);
  const junction = findTable(result, request.id);
  if (junction) return t("addsTable", { table: junction.name });

  const existing = findTable(document, request.childTableId)?.columns.length ?? 0;
  const child = findTable(result, request.childTableId);
  const added = child?.columns.slice(existing).map((column) => column.name) ?? [];
  return t("addsColumns", { columns: format.list(added), child: child?.name ?? "" });
}
