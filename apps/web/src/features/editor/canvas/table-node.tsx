"use client";

import { findTable, foreignKeyOf, formatColumnType, type Column, type Table } from "@schemapilot/schema-core";
import { Handle, Position, useConnection, type Node, type NodeProps } from "@xyflow/react";
import { KeyRound, Link2, TriangleAlert } from "lucide-react";
import { memo } from "react";
import { useTranslations } from "use-intl";
import { cn } from "@/lib/utils";
import { useEditor } from "../editor-context";
import { useActiveColumnIds } from "./use-active-relationship";
import { COLUMN_ROW_HEIGHT, TABLE_HEADER_HEIGHT } from "./geometry";

export type TableNodeType = Node<Record<string, never>, "table">;

export const SOURCE_HANDLE_ID = "start";
export const TARGET_HANDLE_ID = "end";

function ColumnRow({
  table,
  column,
  emphasis,
}: {
  table: Table;
  column: Column;
  emphasis: "lit" | "dim" | null;
}) {
  const isPrimaryKey = table.primaryKey.includes(column.id);
  const isForeignKey = foreignKeyOf(table, column.id) !== undefined;

  return (
    <li
      style={{ height: COLUMN_ROW_HEIGHT }}
      className={cn(
        "flex items-center gap-1.5 px-2.5 font-mono text-xs transition-[opacity,background-color]",
        emphasis === "lit" && "bg-accent",
        emphasis === "dim" && "opacity-45",
      )}
    >
      <span className="flex w-4 shrink-0 justify-center [&_svg]:size-3.5" aria-hidden>
        {isPrimaryKey ? <KeyRound className="text-key" /> : isForeignKey && <Link2 className="text-route" />}
      </span>
      <span className="min-w-0 flex-1 truncate">{column.name || "—"}</span>
      <span className="max-w-28 shrink-0 truncate text-muted-foreground">
        {formatColumnType(column.type)}
        {column.nullable && "?"}
      </span>
    </li>
  );
}

const SIDE_HANDLE_CLASSES =
  "size-3 rounded-full border-2 border-card bg-primary opacity-0 transition-opacity group-hover:opacity-100 group-data-selected:opacity-100";

export const TableNode = memo(function TableNode({ id, selected }: NodeProps<TableNodeType>) {
  const t = useTranslations("editor");
  const table = useEditor((state) => findTable(state.document, id));
  const hasIssues = useEditor((state) => state.issues.some((issue) => issue.tableId === id));
  const activeColumnIds = useActiveColumnIds(id);
  const isConnecting = useConnection((connection) => connection.inProgress);
  if (!table) return null;

  function emphasisOf(columnId: string) {
    if (!activeColumnIds) return null;
    return activeColumnIds.includes(columnId) ? "lit" : "dim";
  }

  return (
    <div
      data-selected={selected || undefined}
      data-guide={`table:${table.name}`}
      className={cn(
        "group h-full w-full animate-table rounded-lg bg-card shadow-sm ring-1 ring-border transition-shadow",
        "hover:ring-route data-selected:ring-2 data-selected:ring-primary",
      )}
    >
      <div
        style={{ height: TABLE_HEADER_HEIGHT }}
        className="flex items-center gap-2 border-b px-3 font-mono text-[13px] font-medium"
      >
        <span className="min-w-0 flex-1 truncate">{table.name || "—"}</span>
        {hasIssues && <TriangleAlert role="img" aria-label={t("hasIssues")} className="size-4 text-danger" />}
      </div>
      <ul>
        {table.columns.map((column) => (
          <ColumnRow key={column.id} table={table} column={column} emphasis={emphasisOf(column.id)} />
        ))}
      </ul>
      <Handle
        id={TARGET_HANDLE_ID}
        type="target"
        position={Position.Left}
        isConnectableStart={false}
        className={cn(
          "inset-0 h-full w-full transform-none rounded-lg border-0 bg-transparent",
          isConnecting ? "hover:bg-primary/10" : "pointer-events-none",
        )}
      />
      <Handle
        id={SOURCE_HANDLE_ID}
        type="source"
        position={Position.Right}
        title={t("canvas.connect")}
        className={cn(SIDE_HANDLE_CLASSES, isConnecting && "pointer-events-none")}
      />
    </div>
  );
});
