"use client";

import {
  COLUMN_TYPE_NAMES,
  createColumnType,
  foreignKeyOf,
  setPrimaryKey,
  updateColumn,
  type Column,
  type ColumnTypeName,
  type Table,
} from "@schemapilot/schema-core";
import { ChevronDown, KeyRound } from "lucide-react";
import { useId, useState } from "react";
import { useTranslations } from "use-intl";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/field";
import { cn } from "@/lib/utils";
import { useEditorStore } from "../editor-context";
import { BEGINNER_TYPES, useEditorMode } from "../editor-mode";
import { ColumnSettings } from "./column-settings";

/** Type names are SQL keywords, so they look the same in every interface language. */
const TYPE_LABELS = Object.fromEntries(COLUMN_TYPE_NAMES.map((name) => [name, name.toUpperCase()])) as Record<
  ColumnTypeName,
  string
>;

export function ColumnEditor({
  table,
  column,
  autoFocus,
}: {
  table: Table;
  column: Column;
  autoFocus: boolean;
}) {
  const t = useTranslations("inspector.column");
  const store = useEditorStore();
  const settingsId = useId();
  const [isOpen, setIsOpen] = useState(false);
  const isPrimaryKey = table.primaryKey.includes(column.id);
  const { shows } = useEditorMode();
  const typeNames = COLUMN_TYPE_NAMES.filter(
    (name) => shows("allTypes") || name === column.type.name || BEGINNER_TYPES.includes(name),
  );

  function togglePrimaryKey() {
    const columnIds = isPrimaryKey
      ? table.primaryKey.filter((id) => id !== column.id)
      : [...table.primaryKey, column.id];
    store.getState().edit((document) => setPrimaryKey(document, table.id, columnIds));
  }

  return (
    <li className={cn("rounded-lg", isOpen && "bg-muted/60 pb-3")}>
      <div className="flex items-center gap-1 py-0.5">
        <Button
          variant="ghost"
          size="icon"
          data-guide={`key:${column.name}`}
          aria-pressed={isPrimaryKey}
          aria-label={t(isPrimaryKey ? "unsetPrimaryKey" : "setPrimaryKey", { name: column.name })}
          title={t("primaryKeyHint")}
          onClick={togglePrimaryKey}
          className={isPrimaryKey ? "text-key hover:text-key" : "text-route"}
        >
          <KeyRound aria-hidden />
        </Button>
        <Input
          aria-label={t("name")}
          autoFocus={autoFocus}
          onFocus={(event) => autoFocus && event.target.select()}
          value={column.name}
          onChange={({ target }) =>
            store
              .getState()
              .edit(
                (document) => updateColumn(document, table.id, column.id, { name: target.value }),
                `column-name:${column.id}`,
              )
          }
          onBlur={() => store.getState().endEditGroup()}
          className="flex-1 font-mono text-xs"
        />
        <Select
          aria-label={t("type")}
          data-guide={`type:${column.name}`}
          value={column.type.name}
          disabled={foreignKeyOf(table, column.id) !== undefined}
          onChange={({ target }) =>
            store.getState().edit((document) =>
              updateColumn(document, table.id, column.id, {
                type: createColumnType(target.value as ColumnTypeName),
              }),
            )
          }
          className="w-30 shrink-0 font-mono text-xs"
        >
          {typeNames.map((name) => (
            <option key={name} value={name}>
              {TYPE_LABELS[name]}
            </option>
          ))}
        </Select>
        <Button
          variant="ghost"
          size="icon"
          data-guide={`settings:${column.name}`}
          aria-expanded={isOpen}
          aria-controls={settingsId}
          aria-label={t("settings", { name: column.name })}
          onClick={() => setIsOpen(!isOpen)}
          className="w-6"
        >
          <ChevronDown aria-hidden className={cn("transition-transform", isOpen && "rotate-180")} />
        </Button>
      </div>
      <div id={settingsId} hidden={!isOpen}>
        {isOpen && <ColumnSettings table={table} column={column} />}
      </div>
    </li>
  );
}
