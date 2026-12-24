"use client";

import { GraduationCap, LayoutTemplate, Link2, Plus, Search, Table2, TriangleAlert } from "lucide-react";
import type { Table } from "@schemapilot/schema-core";
import Link from "next/link";
import { memo, useState } from "react";
import { useLocale, useTranslations } from "use-intl";
import { EmptyState } from "@/components/empty-state";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/field";
import { AssistantButton } from "@/features/assistant/assistant-button";
import { cn } from "@/lib/utils";
import { useEditor, useEditorStore } from "./editor-context";
import { useEditorMode } from "./editor-mode";
import { TABLE_TEMPLATE_NAMES } from "./table-templates";
import { useAddTable } from "./use-add-table";
import { useOpenRelationshipDialog } from "./use-open-relationship-dialog";

/** Lists the tables. `onOpen` runs after a table is chosen or created. */
export function TableList({ onOpen }: { onOpen?: () => void }) {
  const t = useTranslations("editor");
  const common = useTranslations("common");
  const locale = useLocale();
  const { isLesson } = useEditorMode();
  const tables = useEditor((state) => state.document.tables);
  const issues = useEditor((state) => state.issues);
  const selection = useEditor((state) => state.selection);
  const addTable = useAddTable();
  const openRelationshipDialog = useOpenRelationshipDialog();
  const [query, setQuery] = useState("");

  const search = query.trim().toLocaleLowerCase(locale);
  const matches = tables.filter(
    ({ name }) => name.toLocaleLowerCase(locale).includes(search) || name.toLowerCase().includes(search),
  );
  const selectedIds = selection.kind === "tables" ? selection.tableIds : [];

  const tablesWithIssues = new Set(issues.map((issue) => issue.tableId));

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="grid gap-1.5 px-3 pb-3">
        <Button
          data-guide="add-table"
          aria-keyshortcuts="Alt+N"
          onClick={() => {
            addTable();
            onOpen?.();
          }}
        >
          <Plus aria-hidden />
          {t("addTable")}
        </Button>
        {!isLesson && (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline">
                <LayoutTemplate aria-hidden />
                {t("addFromTemplate")}
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent>
              {TABLE_TEMPLATE_NAMES.map((name) => (
                <DropdownMenuItem
                  key={name}
                  onSelect={() => {
                    addTable(name);
                    onOpen?.();
                  }}
                >
                  {t(`templates.${name}`)}
                  <span className="ml-auto pl-6 font-mono text-xs text-muted-foreground">{name}</span>
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
        )}
        <Button
          variant="outline"
          data-guide="add-relationship"
          aria-keyshortcuts="Alt+R"
          disabled={tables.length === 0}
          onClick={openRelationshipDialog}
        >
          <Link2 aria-hidden />
          {t("addRelationship")}
        </Button>
        {!isLesson && <AssistantButton />}
      </div>
      {tables.length === 0 ? (
        <EmptyState title={t("empty.tables.title")} description={t("empty.tables.description")} />
      ) : (
        <>
          <div className="relative px-3 pb-2">
            <Search
              aria-hidden
              className="pointer-events-none absolute top-1/2 left-5 -mt-1 size-3.5 -translate-y-1/2 text-muted-foreground"
            />
            <Input
              type="search"
              aria-label={t("searchTables")}
              placeholder={t("searchTables")}
              value={query}
              onChange={({ target }) => setQuery(target.value)}
              className="pl-7"
            />
          </div>
          <ul className="min-h-0 flex-1 overflow-auto px-1.5 pb-3">
            {matches.map((table) => (
              <TableItem
                key={table.id}
                table={table}
                isSelected={selectedIds.includes(table.id)}
                hasIssues={tablesWithIssues.has(table.id)}
                onOpen={onOpen}
              />
            ))}
            {matches.length === 0 && (
              <li className="px-2 py-1 text-[13px] text-muted-foreground">{t("noMatches")}</li>
            )}
          </ul>
        </>
      )}
      {!isLesson && (
        <div className="mt-auto border-t p-1.5">
          <Button variant="ghost" asChild className="w-full justify-start px-2">
            <Link href="/academy">
              <GraduationCap aria-hidden />
              {common("academy")}
            </Link>
          </Button>
        </div>
      )}
    </div>
  );
}

/** Memoized so that typing in a large design only updates the row that changes. */
const TableItem = memo(function TableItem({
  table,
  isSelected,
  hasIssues,
  onOpen,
}: {
  table: Table;
  isSelected: boolean;
  hasIssues: boolean;
  onOpen: (() => void) | undefined;
}) {
  const t = useTranslations("editor");
  const store = useEditorStore();

  function open() {
    store.getState().select({ kind: "tables", tableIds: [table.id] });
    store.getState().revealTable(table.id);
    onOpen?.();
  }

  return (
    <li>
      <Button
        variant="ghost"
        data-guide={`table:${table.name}`}
        aria-current={isSelected || undefined}
        onClick={open}
        className={cn(
          "w-full justify-start px-2 font-mono text-xs font-normal",
          isSelected && "bg-accent text-accent-foreground",
        )}
      >
        <Table2 aria-hidden className="text-route" />
        <span className="min-w-0 flex-1 truncate text-left">{table.name || "—"}</span>
        {hasIssues && <TriangleAlert role="img" aria-label={t("hasIssues")} className="text-danger" />}
      </Button>
    </li>
  );
});
