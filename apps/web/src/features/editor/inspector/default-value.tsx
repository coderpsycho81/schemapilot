"use client";

import {
  allowedDefaultKinds,
  initialDefaultLiteral,
  type ColumnDefault,
  type ColumnType,
} from "@schemapilot/schema-core";
import { useTranslations } from "use-intl";
import { Field, Input, Select } from "@/components/ui/field";
import { useEditorStore } from "../editor-context";
import { useEditorMode } from "../editor-mode";
import { Explain } from "../explain";
import { useColumnEdit, type ColumnProps } from "./use-column-edit";

const DEFAULT_LABELS = {
  literal: "defaultLiteral",
  now: "defaultNow",
  uuid: "defaultUuid",
  expression: "defaultExpression",
} as const satisfies Record<ColumnDefault["kind"], string>;

function createDefault(kind: string, type: ColumnType): ColumnDefault | null {
  switch (kind) {
    case "literal":
      return { kind, value: initialDefaultLiteral(type) };
    case "expression":
      return { kind, sql: "" };
    case "now":
    case "uuid":
      return { kind };
    default:
      return null;
  }
}

export function DefaultValue({ table, column }: ColumnProps) {
  const t = useTranslations("inspector.column");
  const store = useEditorStore();
  const edit = useColumnEdit({ table, column });
  const current = column.default;
  const { shows } = useEditorMode();
  const kinds = allowedDefaultKinds(column).filter(
    (kind) => kind !== "expression" || current?.kind === kind || shows("expressions"),
  );

  return (
    <div className="grid gap-2">
      <Field label={t("default")} help={<Explain term="default" />}>
        {(id) => (
          <Select
            id={id}
            value={current?.kind ?? ""}
            onChange={({ target }) => edit({ default: createDefault(target.value, column.type) })}
          >
            <option value="">{t("defaultNone")}</option>
            {kinds.map((kind) => (
              <option key={kind} value={kind}>
                {t(DEFAULT_LABELS[kind])}
              </option>
            ))}
          </Select>
        )}
      </Field>
      {current?.kind === "literal" && (
        <LiteralInput
          label={t("defaultLiteralValue")}
          type={column.type}
          value={current.value}
          onChange={(value) => edit({ default: { kind: "literal", value } }, "column-default")}
          onBlur={() => store.getState().endEditGroup()}
        />
      )}
      {current?.kind === "expression" && (
        <Input
          aria-label={t("defaultExpressionValue")}
          value={current.sql}
          onChange={({ target }) =>
            edit({ default: { kind: "expression", sql: target.value } }, "column-default")
          }
          onBlur={() => store.getState().endEditGroup()}
          className="font-mono text-xs"
        />
      )}
    </div>
  );
}

const BOOLEAN_VALUES = ["true", "false"];

/** Shown as an example of the expected format, which is the same in every language. */
const PLACEHOLDERS: Partial<Record<ColumnType["name"], string>> = {
  date: "2025-01-31",
  time: "09:30",
  timestamp: "2025-01-31 09:30",
  timestamptz: "2025-01-31 09:30",
  binary: "00ff",
};

interface LiteralInputProps {
  label: string;
  type: ColumnType;
  value: string;
  onChange: (value: string) => void;
  onBlur: () => void;
}

/** Offers a choice when the type allows only certain values, and a text field otherwise. */
function LiteralInput({ label, type, value, onChange, onBlur }: LiteralInputProps) {
  const choices = type.name === "enum" ? type.values : type.name === "boolean" ? BOOLEAN_VALUES : null;
  if (!choices) {
    return (
      <Input
        aria-label={label}
        value={value}
        placeholder={PLACEHOLDERS[type.name]}
        onChange={({ target }) => onChange(target.value)}
        onBlur={onBlur}
      />
    );
  }
  return (
    <Select
      aria-label={label}
      value={value}
      onChange={({ target }) => onChange(target.value)}
      onBlur={onBlur}
      className="font-mono text-xs"
    >
      {!choices.includes(value) && <option value={value}>{value}</option>}
      {choices.map((choice) => (
        <option key={choice} value={choice}>
          {choice}
        </option>
      ))}
    </Select>
  );
}
