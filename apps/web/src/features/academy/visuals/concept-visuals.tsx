"use client";

import type { Cardinality, ColumnTypeName } from "@schemapilot/schema-core";
import { useState } from "react";
import { useTranslations } from "use-intl";
import { cn } from "@/lib/utils";
import { Choices } from "./choices";
import { VisualNote } from "./data-table";

const TYPE_EXAMPLES = {
  integer: ["42", "-7", "1500"],
  bigint: ["9007199254740993"],
  decimal: ["19.99", "0.50"],
  boolean: ["true", "false"],
  varchar: ["Ada", "ada@example.com"],
  text: ["A long description that can go on…"],
  date: ["2026-04-23"],
  timestamp: ["2026-04-23 14:30:00"],
} satisfies Partial<Record<ColumnTypeName, string[]>>;

type ExampleType = keyof typeof TYPE_EXAMPLES;
const EXAMPLE_TYPES = Object.keys(TYPE_EXAMPLES) as ExampleType[];

export function TypesVisual() {
  const t = useTranslations("academy.visuals.types");
  const types = useTranslations("types");
  const [type, setType] = useState<ExampleType>("integer");

  return (
    <>
      <Choices
        label={t("label")}
        options={EXAMPLE_TYPES}
        value={type}
        nameOf={(option) => option.toUpperCase()}
        onChange={setType}
      />
      <div aria-live="polite" className="rounded-lg border bg-canvas p-3">
        <p className="text-sm">
          <span className="font-mono text-route">{type.toUpperCase()}</span>: {types(type)}
        </p>
        <p className="mt-2 text-xs text-muted-foreground">{t("examples")}</p>
        <ul className="mt-1 flex flex-wrap gap-1.5 font-mono text-xs">
          {TYPE_EXAMPLES[type].map((example) => (
            <li key={example} className="rounded bg-muted px-1.5 py-0.5">
              {example}
            </li>
          ))}
        </ul>
      </div>
    </>
  );
}

const DIAGRAM = { width: 280, rowHeight: 34, top: 40, leftX: 74, rightX: 206, dotRadius: 5 };

interface CardinalityExample {
  names: [left: string, right: string];
  left: string[];
  right: string[];
  /** Pairs of row positions that belong together. */
  links: [left: number, right: number][];
}

const CARDINALITY_EXAMPLES: Record<Cardinality, CardinalityExample> = {
  oneToOne: {
    names: ["users", "profiles"],
    left: ["Ada", "Deniz", "Mert"],
    right: ["#1", "#2", "#3"],
    links: [
      [0, 0],
      [1, 1],
      [2, 2],
    ],
  },
  oneToMany: {
    names: ["users", "posts"],
    left: ["Ada", "Deniz"],
    right: ["#1", "#2", "#3"],
    links: [
      [0, 0],
      [0, 1],
      [1, 2],
    ],
  },
  manyToMany: {
    names: ["posts", "tags"],
    left: ["#1", "#2", "#3"],
    right: ["sql", "news", "tips"],
    links: [
      [0, 0],
      [0, 1],
      [1, 0],
      [2, 1],
      [2, 2],
    ],
  },
};
const CARDINALITIES = Object.keys(CARDINALITY_EXAMPLES) as Cardinality[];

export function CardinalityVisual() {
  const t = useTranslations("academy.visuals.cardinality");
  const relationship = useTranslations("relationship");
  const [kind, setKind] = useState<Cardinality>("oneToOne");
  const { names, left, right, links } = CARDINALITY_EXAMPLES[kind];
  const rowY = (index: number) => DIAGRAM.top + DIAGRAM.rowHeight * index;

  return (
    <>
      <Choices
        label={t("label")}
        options={CARDINALITIES}
        value={kind}
        nameOf={(option) => relationship(`${option}.name`)}
        onChange={setKind}
      />
      <svg
        key={kind}
        role="img"
        aria-label={t(kind)}
        viewBox={`0 0 ${DIAGRAM.width} ${rowY(3)}`}
        className="w-full max-w-sm rounded-lg border bg-canvas font-mono text-[11px]"
      >
        <text x={DIAGRAM.leftX} y="18" textAnchor="end" className="fill-muted-foreground">
          {names[0]}
        </text>
        <text x={DIAGRAM.rightX} y="18" className="fill-muted-foreground">
          {names[1]}
        </text>
        {links.map(([from, to], index) => (
          <path
            key={`${from}-${to}`}
            d={`M${DIAGRAM.leftX} ${rowY(from)}L${DIAGRAM.rightX} ${rowY(to)}`}
            pathLength="1"
            className="animate-draw stroke-primary"
            strokeWidth="1.5"
            style={{ animationDelay: `${index * 180}ms` }}
          />
        ))}
        {left.map((name, index) => (
          <g key={name}>
            <circle cx={DIAGRAM.leftX} cy={rowY(index)} r={DIAGRAM.dotRadius} className="fill-key" />
            <text x={DIAGRAM.leftX - 12} y={rowY(index) + 4} textAnchor="end" className="fill-foreground">
              {name}
            </text>
          </g>
        ))}
        {right.map((name, index) => (
          <g key={name}>
            <circle cx={DIAGRAM.rightX} cy={rowY(index)} r={DIAGRAM.dotRadius} className="fill-key" />
            <text x={DIAGRAM.rightX + 12} y={rowY(index) + 4} className="fill-foreground">
              {name}
            </text>
          </g>
        ))}
      </svg>
      <VisualNote>{t(kind)}</VisualNote>
    </>
  );
}

const SQL_LINES = {
  create: "CREATE TABLE customers (",
  id: "  id BIGINT PRIMARY KEY,",
  name: "  full_name VARCHAR(255) NOT NULL",
  end: ");",
} as const;
type SqlLine = keyof typeof SQL_LINES;
const SQL_LINE_IDS = Object.keys(SQL_LINES) as SqlLine[];

export function SqlLinesVisual() {
  const t = useTranslations("academy.visuals.sqlLines");
  const [line, setLine] = useState<SqlLine>("create");

  return (
    <>
      <div
        role="group"
        aria-label={t("label")}
        className="grid overflow-x-auto rounded-lg border bg-canvas py-1"
      >
        {SQL_LINE_IDS.map((id) => (
          <button
            key={id}
            type="button"
            aria-pressed={id === line}
            onClick={() => setLine(id)}
            className={cn(
              "min-h-7 cursor-pointer px-3 text-left font-mono text-[11px] whitespace-pre -outline-offset-2 transition-colors hover:bg-accent pointer-coarse:min-h-11",
              id === line && "bg-primary/20",
            )}
          >
            {SQL_LINES[id]}
          </button>
        ))}
      </div>
      <VisualNote>{t(line)}</VisualNote>
    </>
  );
}
