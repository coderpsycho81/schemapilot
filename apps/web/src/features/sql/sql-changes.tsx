import type { SchemaChange } from "@schemapilot/sql-import";
import { Minus, Pencil, Plus } from "lucide-react";
import { useFormatter, useTranslations } from "use-intl";

function iconOf(kind: SchemaChange["kind"]) {
  if (kind.endsWith("Added")) return <Plus aria-hidden className="mt-0.5 size-4 shrink-0 text-primary" />;
  if (kind.endsWith("Removed")) return <Minus aria-hidden className="mt-0.5 size-4 shrink-0 text-danger" />;
  return <Pencil aria-hidden className="mt-0.5 size-4 shrink-0 text-muted-foreground" />;
}

/** Describes in words what an edited SQL script would change in the design. */
export function SqlChanges({ changes }: { changes: readonly SchemaChange[] }) {
  const t = useTranslations("sqlEdit");
  const format = useFormatter();

  function describe(change: SchemaChange): string {
    switch (change.kind) {
      case "tableAdded":
      case "tableRemoved":
        return t(`changes.${change.kind}`, { table: change.table });
      case "tableRenamed":
        return t("changes.tableRenamed", { table: change.table, from: change.from });
      case "columnAdded":
      case "columnRemoved":
        return t(`changes.${change.kind}`, { table: change.table, column: change.column });
      case "columnRenamed":
        return t("changes.columnRenamed", { table: change.table, column: change.column, from: change.from });
      case "columnChanged": {
        const aspects = format.list(change.aspects.map((aspect) => t(`columnAspects.${aspect}`)));
        return t("changes.columnChanged", { table: change.table, column: change.column, aspects });
      }
      case "tableChanged": {
        const aspects = format.list(change.aspects.map((aspect) => t(`tableAspects.${aspect}`)));
        return t("changes.tableChanged", { table: change.table, aspects });
      }
    }
  }

  return (
    <ul className="max-h-80 space-y-1.5 overflow-auto">
      {changes.map((change, index) => (
        <li key={index} className="flex gap-2">
          {iconOf(change.kind)}
          <span className="min-w-0 break-words">{describe(change)}</span>
        </li>
      ))}
    </ul>
  );
}
