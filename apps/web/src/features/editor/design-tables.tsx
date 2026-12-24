import {
  findTable,
  foreignKeyOf,
  formatColumnType,
  type SchemaDocument,
  type Table,
} from "@schemapilot/schema-core";
import { useTranslations } from "use-intl";

/** Shows tables that are about to be added, for review. */
export function DesignTables({ design }: { design: SchemaDocument }) {
  const t = useTranslations("design");

  return (
    <section>
      <h3 className="font-semibold">{t("newTables", { count: design.tables.length })}</h3>
      <ul className="mt-2 grid gap-2 sm:grid-cols-2">
        {design.tables.map((table) => (
          <TableSummary key={table.id} table={table} design={design} />
        ))}
      </ul>
    </section>
  );
}

function TableSummary({ table, design }: { table: Table; design: SchemaDocument }) {
  const t = useTranslations("design");

  return (
    <li className="min-w-0 rounded-lg border bg-card p-3">
      <h4 className="font-mono text-xs font-semibold break-words">{table.name}</h4>
      {table.isJunction && <p className="text-xs text-muted-foreground">{t("linkingTable")}</p>}
      {table.description && <p className="text-xs text-pretty text-muted-foreground">{table.description}</p>}
      <ul className="mt-1.5 space-y-0.5 font-mono text-xs">
        {table.columns.map((column) => {
          const key = foreignKeyOf(table, column.id);
          const target = key && findTable(design, key.targetTableId);
          return (
            <li key={column.id} className="flex flex-wrap gap-x-2" title={column.description || undefined}>
              <span className="break-all">{column.name}</span>
              <span className="text-muted-foreground">
                {target ? `→ ${target.name}` : formatColumnType(column.type)}
              </span>
            </li>
          );
        })}
      </ul>
    </li>
  );
}
