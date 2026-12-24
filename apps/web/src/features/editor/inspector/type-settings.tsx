"use client";

import {
  foreignKeyOf,
  MAX_CHAR_LENGTH,
  MAX_DECIMAL_PRECISION,
  MAX_DECIMAL_SCALE,
  MAX_VARCHAR_LENGTH,
  type ColumnType,
} from "@schemapilot/schema-core";
import { generatedType } from "@schemapilot/sql-engine";
import { useState } from "react";
import { useTranslations } from "use-intl";
import { Field, Input, NumberInput, Textarea } from "@/components/ui/field";
import { DIALECT_NAMES } from "@/features/sql/dialect-names";
import { useEditor, useEditorStore } from "../editor-context";
import { useColumnEdit, type ColumnProps } from "./use-column-edit";

export function TypeParameters({ table, column }: ColumnProps) {
  const t = useTranslations("inspector.column");
  const store = useEditorStore();
  const edit = useColumnEdit({ table, column });
  const { type } = column;
  const isInherited = foreignKeyOf(table, column.id) !== undefined;

  function parameter(
    label: string,
    value: number,
    [min, max]: [number, number],
    change: (next: number) => ColumnType,
  ) {
    return (
      <Field label={label}>
        {(id) => (
          <NumberInput
            id={id}
            value={value}
            min={min}
            max={max}
            disabled={isInherited}
            onValueChange={(next) => edit({ type: change(next) }, "column-type")}
            onBlur={() => store.getState().endEditGroup()}
          />
        )}
      </Field>
    );
  }

  if (type.name === "varchar" || type.name === "char") {
    const max = type.name === "varchar" ? MAX_VARCHAR_LENGTH : MAX_CHAR_LENGTH;
    return parameter(t("length"), type.length, [1, max], (length) => ({ ...type, length }));
  }
  if (type.name === "decimal") {
    return (
      <div className="grid grid-cols-2 gap-3">
        {parameter(
          t("precision"),
          type.precision,
          [Math.max(1, type.scale), MAX_DECIMAL_PRECISION],
          (precision) => ({
            ...type,
            precision,
          }),
        )}
        {parameter(t("scale"), type.scale, [0, Math.min(type.precision, MAX_DECIMAL_SCALE)], (scale) => ({
          ...type,
          scale,
        }))}
      </div>
    );
  }
  return type.name === "enum" ? <EnumValues type={type} isInherited={isInherited} edit={edit} /> : null;
}

interface EnumValuesProps {
  type: Extract<ColumnType, { name: "enum" }>;
  isInherited: boolean;
  edit: ReturnType<typeof useColumnEdit>;
}

/** Keeps the text as typed while editing, so that unfinished lines do not disappear. */
function EnumValues({ type, isInherited, edit }: EnumValuesProps) {
  const t = useTranslations("inspector.column");
  const store = useEditorStore();
  const [draft, setDraft] = useState<string | null>(null);

  return (
    <Field label={t("enumValues")}>
      {(id) => (
        <Textarea
          id={id}
          rows={Math.max(3, type.values.length + 1)}
          disabled={isInherited}
          value={draft ?? type.values.join("\n")}
          onChange={({ target }) => {
            setDraft(target.value);
            const values = target.value.split("\n").map((line) => line.trim());
            edit({ type: { ...type, values: values.filter((value) => value !== "") } }, "column-type");
          }}
          onBlur={() => {
            setDraft(null);
            store.getState().endEditGroup();
          }}
        />
      )}
    </Field>
  );
}

/** Replaces the generated type for the selected database only. */
export function ExactType({ table, column }: ColumnProps) {
  const t = useTranslations("inspector.column");
  const store = useEditorStore();
  const dialect = useEditor((state) => state.dialect);
  const edit = useColumnEdit({ table, column });

  function change(value: string) {
    const nativeTypes = { ...column.nativeTypes };
    if (value.trim()) nativeTypes[dialect] = value;
    else delete nativeTypes[dialect];
    edit({ nativeTypes }, `native-type-${dialect}`);
  }

  return (
    <Field label={t("exactType", { dialect: DIALECT_NAMES[dialect] })} hint={t("exactTypeHint")}>
      {(id) => (
        <Input
          id={id}
          value={column.nativeTypes[dialect] ?? ""}
          placeholder={generatedType(column, dialect)}
          onChange={({ target }) => change(target.value)}
          onBlur={() => store.getState().endEditGroup()}
          className="font-mono text-xs"
        />
      )}
    </Field>
  );
}
