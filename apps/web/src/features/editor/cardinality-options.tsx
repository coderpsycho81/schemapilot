"use client";

import type { Cardinality } from "@schemapilot/schema-core";
import { useId } from "react";
import { useTranslations } from "use-intl";

const CARDINALITIES: Cardinality[] = ["oneToOne", "oneToMany", "manyToMany"];

interface CardinalityOptionsProps {
  legend: string;
  value: Cardinality;
  parentName: string;
  childName: string;
  disabledOptions?: readonly Cardinality[];
  onChange: (cardinality: Cardinality) => void;
}

export function CardinalityOptions({
  legend,
  value,
  parentName,
  childName,
  disabledOptions = [],
  onChange,
}: CardinalityOptionsProps) {
  const t = useTranslations("relationship");
  const groupName = useId();

  return (
    <fieldset className="grid gap-1.5">
      <legend className="mb-1.5 text-xs text-muted-foreground">{legend}</legend>
      {CARDINALITIES.map((option) => (
        <label
          key={option}
          className="flex cursor-pointer gap-2.5 rounded-lg border px-3 py-2 transition-colors hover:border-route has-checked:border-primary has-checked:bg-primary/8 has-disabled:cursor-default has-disabled:opacity-55"
        >
          <input
            type="radio"
            name={groupName}
            checked={value === option}
            disabled={disabledOptions.includes(option)}
            onChange={() => onChange(option)}
            className="mt-0.5 size-4 shrink-0 accent-primary"
          />
          <span className="min-w-0">
            <span className="block text-[13px] font-medium">{t(`${option}.name`)}</span>
            <span className="block text-xs break-words text-muted-foreground">
              {t(`${option}.sentence`, { parent: parentName, child: childName })}
            </span>
          </span>
        </label>
      ))}
    </fieldset>
  );
}
