"use client";

import {
  createId,
  findColumn,
  removeColumnSet,
  saveColumnSet,
  type ColumnSet,
  type Table,
} from "@schemapilot/schema-core";
import { Plus, Trash2 } from "lucide-react";
import { useTranslations } from "use-intl";
import { IconButton } from "@/components/icon-button";
import { Checkbox } from "@/components/ui/field";
import { useEditorStore } from "../editor-context";
import { Explain } from "../explain";
import { InspectorSection } from "./inspector-section";

type ColumnSetKind = "uniques" | "indexes";

/** A single unique column is a column setting, so only combinations are listed here. */
const MIN_COLUMNS: Record<ColumnSetKind, number> = { uniques: 2, indexes: 1 };

const LABELS = {
  uniques: { title: "uniques", hint: "uniquesHint", add: "addUnique", remove: "removeUnique" },
  indexes: { title: "indexes", hint: "indexesHint", add: "addIndex", remove: "removeIndex" },
} as const;

export function ColumnSets({ table, kind }: { table: Table; kind: ColumnSetKind }) {
  const t = useTranslations("inspector.sets");
  const store = useEditorStore();
  const minimum = MIN_COLUMNS[kind];
  const labels = LABELS[kind];
  const sets = table[kind].filter((set) => set.columnIds.length >= minimum);

  function save(set: ColumnSet) {
    store.getState().edit((document) => saveColumnSet(document, table.id, kind, set));
  }

  return (
    <InspectorSection
      title={t(labels.title)}
      help={kind === "indexes" && <Explain term="index" />}
      action={
        <IconButton
          label={t(labels.add)}
          data-guide={`add-${kind}`}
          disabled={table.columns.length < minimum}
          onClick={() =>
            save({ id: createId(), columnIds: table.columns.slice(-minimum).map((column) => column.id) })
          }
        >
          <Plus aria-hidden />
        </IconButton>
      }
    >
      <p className="text-xs text-pretty text-muted-foreground">{t(labels.hint)}</p>
      {sets.map((set) => (
        <div key={set.id} className="mt-2 flex items-start gap-1 rounded-lg border py-1 pr-1 pl-3">
          <details className="min-w-0 flex-1">
            <summary className="cursor-pointer py-1.5 font-mono text-xs break-words">
              {set.columnIds.map((columnId) => findColumn(table, columnId)?.name).join(", ")}
            </summary>
            <fieldset className="pb-1">
              <legend className="text-xs text-muted-foreground">{t("choose")}</legend>
              {table.columns.map((column) => {
                const isIncluded = set.columnIds.includes(column.id);
                return (
                  <Checkbox
                    key={column.id}
                    label={column.name}
                    checked={isIncluded}
                    disabled={isIncluded && set.columnIds.length === minimum}
                    onChange={() =>
                      save({
                        id: set.id,
                        columnIds: isIncluded
                          ? set.columnIds.filter((id) => id !== column.id)
                          : [...set.columnIds, column.id],
                      })
                    }
                  />
                );
              })}
            </fieldset>
          </details>
          <IconButton
            label={t(labels.remove)}
            onClick={() =>
              store.getState().edit((document) => removeColumnSet(document, table.id, kind, set.id))
            }
          >
            <Trash2 aria-hidden />
          </IconButton>
        </div>
      ))}
    </InspectorSection>
  );
}
