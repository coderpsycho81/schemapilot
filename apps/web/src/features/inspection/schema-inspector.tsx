"use client";

import {
  findColumn,
  findTable,
  fixFindings,
  formatColumnType,
  type DesignFinding,
} from "@schemapilot/schema-core";
import { CircleAlert, Lightbulb, TriangleAlert, type LucideIcon } from "lucide-react";
import { useTranslations } from "use-intl";
import { EmptyState } from "@/components/empty-state";
import { Button } from "@/components/ui/button";
import { useEditor, useEditorStore } from "@/features/editor/editor-context";
import { DIALECT_NAMES } from "@/features/sql/dialect-names";
import { cn } from "@/lib/utils";
import type { FindingGroup, Place, Severity } from "./findings";
import { countPlaces, useFindings } from "./use-findings";

const SEVERITY_STYLES: Record<Severity, { icon: LucideIcon; className: string }> = {
  error: { icon: CircleAlert, className: "text-danger" },
  warning: { icon: TriangleAlert, className: "text-key" },
  suggestion: { icon: Lightbulb, className: "text-primary" },
};

/** Lists errors and advice. `onOpen` runs after a table is chosen, for layouts that show it elsewhere. */
export function SchemaInspector({ onOpen }: { onOpen?: () => void }) {
  const t = useTranslations("inspection");
  const groups = useFindings();
  const isEmpty = useEditor((state) => state.document.tables.length === 0);
  const dialect = useEditor((state) => state.dialect);

  if (isEmpty) return <EmptyState title={t("empty.title")} description={t("empty.description")} />;
  if (groups.length === 0)
    return <EmptyState title={t("clean.title")} description={t("clean.description")} />;

  return (
    <div className="px-3 pb-3">
      <p className="text-[13px] font-medium">{t("summary", countPlaces(groups))}</p>
      <p className="mt-0.5 max-w-prose text-xs text-pretty text-muted-foreground">
        {t("note", { dialect: DIALECT_NAMES[dialect] })}
      </p>
      <ul className="mt-3 divide-y border-y">
        {groups.map((group) => (
          <FindingItem key={group.code} group={group} onOpen={onOpen} />
        ))}
      </ul>
    </div>
  );
}

function FindingItem({ group, onOpen }: { group: FindingGroup; onOpen?: (() => void) | undefined }) {
  const t = useTranslations("inspection");
  const store = useEditorStore();
  const { icon: Icon, className } = SEVERITY_STYLES[group.severity];
  const fixable = group.places.flatMap(({ fixable: finding }) => finding ?? []);

  function fix(findings: DesignFinding[]) {
    store.getState().edit((document) => fixFindings(document, findings));
  }

  return (
    <li className="grid gap-x-6 gap-y-2 py-3 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      <div className="flex gap-2.5">
        <Icon aria-hidden className={cn("mt-0.5 size-4 shrink-0", className)} />
        <div className="min-w-0 text-[13px] leading-relaxed text-pretty">
          <h3 className="font-semibold">
            {t(`codes.${group.code}.title`)}
            <span className={cn("ml-2 text-xs font-medium", className)}>
              {t(`severity.${group.severity}`)}
            </span>
          </h3>
          <p>{t(`codes.${group.code}.why`)}</p>
          <p className="text-muted-foreground">
            <span className="font-medium">{t("correction")}</span> {t(`codes.${group.code}.fix`)}
          </p>
        </div>
      </div>
      <div className="pl-6.5 lg:pl-0">
        <ul>
          {group.places.map((place, index) => (
            <PlaceItem key={index} place={place} onOpen={onOpen} onFix={fix} />
          ))}
        </ul>
        {fixable.length > 1 && (
          <Button variant="outline" className="mt-1.5" onClick={() => fix(fixable)}>
            {t("fixAll", { count: fixable.length })}
          </Button>
        )}
      </div>
    </li>
  );
}

interface PlaceItemProps {
  place: Place;
  onOpen?: (() => void) | undefined;
  onFix: (findings: DesignFinding[]) => void;
}

function PlaceItem({ place: { tableId, columnIds, foreignKeyId, fixable }, onOpen, onFix }: PlaceItemProps) {
  const t = useTranslations("inspection");
  const store = useEditorStore();
  const document = useEditor((state) => state.document);
  const table = findTable(document, tableId);
  if (!table) return null;

  const key = table.foreignKeys.find((candidate) => candidate.id === foreignKeyId);
  const target = key && findTable(document, key.targetTableId);
  const columns = columnIds.map((id) => findColumn(table, id)?.name || "—").join(", ");
  const name = table.name || "—";
  const label = target ? `${name} → ${target.name}` : columns ? `${name}.${columns}` : name;
  const newType = fixable?.fix?.kind === "changeType" ? ` → ${formatColumnType(fixable.fix.type)}` : "";

  function open() {
    const { select, revealTable } = store.getState();
    select(
      key ? { kind: "relationship", tableId, foreignKeyId: key.id } : { kind: "tables", tableIds: [tableId] },
    );
    revealTable(tableId);
    onOpen?.();
  }

  return (
    <li className="flex items-center gap-1">
      <button
        type="button"
        onClick={open}
        className="min-h-7 min-w-0 flex-1 cursor-pointer rounded-md px-2 py-1 text-left font-mono text-xs break-words transition-colors hover:bg-accent pointer-coarse:min-h-11"
      >
        {label}
        <span className="text-muted-foreground">{newType}</span>
      </button>
      {fixable && (
        <Button variant="ghost" aria-label={t("fixLabel", { place: label })} onClick={() => onFix([fixable])}>
          {t("fix")}
        </Button>
      )}
    </li>
  );
}
