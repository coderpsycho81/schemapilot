"use client";

import {
  canAutoIncrement,
  createId,
  dependsOn,
  foreignKeyOf,
  isUnique,
  moveColumn,
  referenceColumn,
  referenceTargets,
  removeColumn,
  removeForeignKey,
  setColumnUnique,
} from "@schemapilot/schema-core";
import { ArrowDown, ArrowUp, Trash2 } from "lucide-react";
import { useTranslations } from "use-intl";
import { IconButton } from "@/components/icon-button";
import { Button } from "@/components/ui/button";
import { Checkbox, Field, Input, Select } from "@/components/ui/field";
import { useEditor, useEditorStore } from "../editor-context";
import { useEditorMode } from "../editor-mode";
import { Explain } from "../explain";
import { DefaultValue } from "./default-value";
import { ExactType, TypeParameters } from "./type-settings";
import { useColumnEdit, type ColumnProps } from "./use-column-edit";

export function ColumnSettings({ table, column }: ColumnProps) {
  const t = useTranslations("inspector");
  const store = useEditorStore();
  const edit = useColumnEdit({ table, column });
  const types = useTranslations("types");
  const { mode, shows } = useEditorMode();
  const isPrimaryKey = table.primaryKey.includes(column.id);
  const isOnlyKey = isPrimaryKey && table.primaryKey.length === 1;
  const position = table.columns.indexOf(column);

  function move(offset: -1 | 1) {
    store.getState().edit((document) => moveColumn(document, table.id, column.id, offset));
  }

  return (
    <div className="grid gap-3 px-3 pt-2">
      {mode === "beginner" && (
        <p className="text-xs text-pretty text-muted-foreground">
          <span className="font-mono">{column.type.name.toUpperCase()}</span>: {types(column.type.name)}
        </p>
      )}
      <TypeParameters table={table} column={column} />
      <div>
        <Checkbox
          label={t("column.nullable")}
          data-guide="nullable"
          help={<Explain term="nullable" />}
          checked={column.nullable}
          disabled={isPrimaryKey}
          onChange={({ target }) => edit({ nullable: target.checked })}
        />
        <Checkbox
          label={t("column.unique")}
          data-guide="unique"
          help={<Explain term="unique" />}
          checked={isUnique(table, [column.id])}
          disabled={isOnlyKey}
          onChange={({ target }) =>
            store
              .getState()
              .edit((document) => setColumnUnique(document, table.id, column.id, target.checked))
          }
        />
        {canAutoIncrement(table, column) && (
          <Checkbox
            label={t("column.autoIncrement")}
            data-guide="auto-increment"
            help={<Explain term="autoIncrement" />}
            checked={column.autoIncrement}
            onChange={({ target }) => edit({ autoIncrement: target.checked })}
          />
        )}
      </div>
      {!column.autoIncrement && <DefaultValue table={table} column={column} />}
      <Reference table={table} column={column} />
      <Field label={t("description")}>
        {(id) => (
          <Input
            id={id}
            spellCheck
            value={column.description}
            onChange={({ target }) => edit({ description: target.value }, "column-description")}
            onBlur={() => store.getState().endEditGroup()}
          />
        )}
      </Field>
      {!foreignKeyOf(table, column.id) &&
        (shows("exactTypes") || Object.keys(column.nativeTypes).length > 0) && (
          <ExactType table={table} column={column} />
        )}
      <div className="flex items-center gap-1">
        <IconButton label={t("column.moveUp")} disabled={position === 0} onClick={() => move(-1)}>
          <ArrowUp aria-hidden />
        </IconButton>
        <IconButton
          label={t("column.moveDown")}
          disabled={position === table.columns.length - 1}
          onClick={() => move(1)}
        >
          <ArrowDown aria-hidden />
        </IconButton>
        <Button
          variant="danger"
          className="ml-auto"
          onClick={() => store.getState().edit((document) => removeColumn(document, table.id, column.id))}
        >
          <Trash2 aria-hidden />
          {t("column.delete")}
        </Button>
      </div>
    </div>
  );
}

function Reference({ table, column }: ColumnProps) {
  const t = useTranslations("inspector.column");
  const store = useEditorStore();
  const document = useEditor((state) => state.document);
  const foreignKey = foreignKeyOf(table, column.id);

  if (foreignKey && foreignKey.columns.length > 1) {
    return <p className="text-xs text-muted-foreground">{t("compositeReference")}</p>;
  }

  const [pair] = foreignKey?.columns ?? [];
  const currentValue = foreignKey && pair ? `${foreignKey.targetTableId}/${pair.targetColumnId}` : "";
  const withoutCurrent = foreignKey ? removeForeignKey(document, table.id, foreignKey.id) : document;
  const targets = referenceTargets(document).filter(
    (target) => !dependsOn(withoutCurrent, target.table.id, target.column.id, table.id, column.id),
  );

  function change(value: string) {
    const target = targets.find((candidate) => `${candidate.table.id}/${candidate.column.id}` === value);
    store.getState().edit((current) => {
      const detached = foreignKey ? removeForeignKey(current, table.id, foreignKey.id) : current;
      if (!target) return detached;
      return referenceColumn(detached, table.id, column.id, {
        id: createId(),
        tableId: target.table.id,
        columnId: target.column.id,
      });
    });
  }

  return (
    <Field label={t("references")} hint={foreignKey && t("typeFollows")} help={<Explain term="foreignKey" />}>
      {(id) => (
        <Select
          id={id}
          value={currentValue}
          onChange={({ target }) => change(target.value)}
          className="font-mono text-xs"
        >
          <option value="">{t("referencesNone")}</option>
          {targets.map((target) => (
            <option key={target.column.id} value={`${target.table.id}/${target.column.id}`}>
              {target.table.name}.{target.column.name}
            </option>
          ))}
        </Select>
      )}
    </Field>
  );
}
