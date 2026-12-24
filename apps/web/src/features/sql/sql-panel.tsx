"use client";

import { DIALECTS, findColumn, findTable, type Dialect } from "@schemapilot/schema-core";
import type { SqlIssue, SqlNote } from "@schemapilot/sql-engine";
import { Check, Copy, Download, SquarePen } from "lucide-react";
import dynamic from "next/dynamic";
import { useEffect, useState } from "react";
import { useTranslations } from "use-intl";
import { EmptyState } from "@/components/empty-state";
import { IconButton } from "@/components/icon-button";
import { Select } from "@/components/ui/field";
import { useEditor, useEditorStore } from "@/features/editor/editor-context";
import { useIssueText } from "@/features/editor/use-issue-text";
import { DIALECT_NAMES } from "./dialect-names";
import { downloadSql } from "@/features/files/download";
import { generateOnce, useGeneratedSql } from "./use-generated-sql";

const COPY_FEEDBACK_MS = 2000;

const SqlCode = dynamic(() => import("./sql-code"), { ssr: false });
const SqlEditDialog = dynamic(() => import("./sql-edit-dialog"), { ssr: false });

export function SqlToolbar({ canEdit }: { canEdit: boolean }) {
  const t = useTranslations("sql");
  const store = useEditorStore();
  const generated = useGeneratedSql();
  const dialect = useEditor((state) => state.dialect);
  const setDialect = useEditor((state) => state.setDialect);
  const [copyResult, setCopyResult] = useState<"copied" | "copyFailed" | null>(null);
  const [editedSql, setEditedSql] = useState<string | null>(null);
  const hasSql = generated.status === "ready" && generated.sql !== "";

  useEffect(() => {
    if (!copyResult) return;
    const timer = setTimeout(() => setCopyResult(null), COPY_FEEDBACK_MS);
    return () => clearTimeout(timer);
  }, [copyResult]);

  /** The panel can be a moment behind the design, so actions generate from the latest one. */
  function withLatestSql(action: (sql: string, projectName: string) => void) {
    const { document, projectName } = store.getState();
    const latest = generateOnce(document, dialect);
    if (latest.status === "ready") action(latest.sql, projectName);
  }

  async function copy(sql: string) {
    try {
      await navigator.clipboard.writeText(sql);
      setCopyResult("copied");
    } catch {
      setCopyResult("copyFailed");
    }
  }

  return (
    <>
      <Select
        aria-label={t("dialect")}
        data-guide="sql-dialect"
        value={dialect}
        onChange={({ target }) => setDialect(target.value as Dialect)}
        className="h-7 w-auto"
      >
        {DIALECTS.map((id) => (
          <option key={id} value={id}>
            {DIALECT_NAMES[id]}
          </option>
        ))}
      </Select>
      <p role="status" className="ml-auto text-xs text-muted-foreground">
        {copyResult && t(copyResult)}
      </p>
      <div className="flex shrink-0 gap-1">
        {canEdit && (
          <IconButton
            label={t("edit")}
            disabled={generated.status === "blocked"}
            onClick={() => withLatestSql(setEditedSql)}
          >
            <SquarePen aria-hidden />
          </IconButton>
        )}
        <IconButton
          label={t("copy")}
          disabled={!hasSql}
          onClick={() => withLatestSql((sql) => void copy(sql))}
        >
          {copyResult === "copied" ? <Check aria-hidden /> : <Copy aria-hidden />}
        </IconButton>
        <IconButton
          label={t("download")}
          disabled={!hasSql}
          onClick={() => withLatestSql((sql, projectName) => downloadSql(sql, projectName, dialect))}
        >
          <Download aria-hidden />
        </IconButton>
      </div>
      {editedSql !== null && <SqlEditDialog sql={editedSql} onClose={() => setEditedSql(null)} />}
    </>
  );
}

/** `onOpen` is called after choosing a problem, for layouts that show its table on another screen. */
export function SqlPanel({ onOpen }: { onOpen?: () => void }) {
  const t = useTranslations("sql");
  const generated = useGeneratedSql();
  const dialect = useEditor((state) => state.dialect);

  if (generated.status === "blocked") return <Problems issues={generated.issues} onOpen={onOpen} />;
  if (generated.sql === "")
    return <EmptyState title={t("empty.title")} description={t("empty.description")} />;

  return (
    <>
      <div className="min-h-0 flex-1">
        <SqlCode value={generated.sql} dialect={dialect} label={t("code")} />
      </div>
      {generated.notes.length > 0 && <Notes notes={generated.notes} dialect={dialect} />}
    </>
  );
}

function Problems({ issues, onOpen }: { issues: SqlIssue[]; onOpen?: (() => void) | undefined }) {
  const t = useTranslations("sql.blocked");
  const store = useEditorStore();
  const describe = useIssueText();
  const document = useEditor((state) => state.document);
  const dialect = useEditor((state) => state.dialect);

  function open({ tableId }: SqlIssue) {
    const { select, revealTable } = store.getState();
    select({ kind: "tables", tableIds: [tableId] });
    revealTable(tableId);
    onOpen?.();
  }

  return (
    <div className="px-3 pb-3">
      <p className="text-[13px] font-semibold text-danger">{t("title", { count: issues.length })}</p>
      <p className="mt-1 text-xs text-muted-foreground">
        {t("description", { dialect: DIALECT_NAMES[dialect] })}
      </p>
      <ul className="-mx-2 mt-2">
        {issues.map((issue, index) => (
          <li key={index}>
            <button
              type="button"
              onClick={() => open(issue)}
              className="w-full cursor-pointer rounded-md px-2 py-1.5 text-left text-[13px] transition-colors hover:bg-accent pointer-coarse:min-h-11"
            >
              <span className="mr-2 font-mono text-xs text-muted-foreground">
                {findTable(document, issue.tableId)?.name}
              </span>
              {describe(issue)}
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

function Notes({ notes, dialect }: { notes: SqlNote[]; dialect: Dialect }) {
  const t = useTranslations("sql");
  const document = useEditor((state) => state.document);

  function columnNames({ columns }: SqlNote): string {
    return columns
      .flatMap(({ tableId, columnId }) => {
        const table = findTable(document, tableId);
        const column = table && findColumn(table, columnId);
        return column ? [`${table.name}.${column.name}`] : [];
      })
      .join(", ");
  }

  return (
    <details className="max-h-1/2 shrink-0 overflow-auto border-t px-3 py-2 text-[13px]">
      <summary className="cursor-pointer text-xs text-muted-foreground">
        {t("notesTitle", { count: notes.length, dialect: DIALECT_NAMES[dialect] })}
      </summary>
      <ul className="mt-2 grid gap-2">
        {notes.map((note) => (
          <li key={note.code}>
            {t(`notes.${note.code}`)}
            <span className="block font-mono text-xs break-words text-muted-foreground">
              {columnNames(note)}
            </span>
          </li>
        ))}
      </ul>
    </details>
  );
}
