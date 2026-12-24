"use client";

import { createId, removeCheck, saveCheck, type Check, type Table } from "@schemapilot/schema-core";
import { Plus, Trash2 } from "lucide-react";
import { useTranslations } from "use-intl";
import { IconButton } from "@/components/icon-button";
import { Input } from "@/components/ui/field";
import { useEditorStore } from "../editor-context";
import { InspectorSection } from "./inspector-section";

export function Checks({ table }: { table: Table }) {
  const t = useTranslations("inspector.checks");
  const store = useEditorStore();

  function save(check: Check, group?: string) {
    store.getState().edit((document) => saveCheck(document, table.id, check), group);
  }

  return (
    <InspectorSection
      title={t("title")}
      action={
        <IconButton label={t("add")} onClick={() => save({ id: createId(), expression: "" })}>
          <Plus aria-hidden />
        </IconButton>
      }
    >
      <p className="text-xs text-pretty text-muted-foreground">{t("hint")}</p>
      {table.checks.map((check) => (
        <div key={check.id} className="mt-2 flex items-center gap-1">
          <Input
            aria-label={t("label")}
            value={check.expression}
            onChange={({ target }) => save({ ...check, expression: target.value }, `check:${check.id}`)}
            onBlur={() => store.getState().endEditGroup()}
            className="font-mono text-xs"
          />
          <IconButton
            label={t("remove")}
            onClick={() => store.getState().edit((document) => removeCheck(document, table.id, check.id))}
          >
            <Trash2 aria-hidden />
          </IconButton>
        </div>
      ))}
    </InspectorSection>
  );
}
