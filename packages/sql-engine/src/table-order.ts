import type { ForeignKey, Table } from "@schemapilot/schema-core";

export interface OrderedTable {
  table: Table;
  /** Foreign keys to tables that are created later, which only happens when tables refer to each other. */
  deferred: ForeignKey[];
}

/** Puts referenced tables first and otherwise keeps the order of the design. */
export function orderTables(tables: readonly Table[]): OrderedTable[] {
  const remaining = [...tables];
  const created = new Set<string>();
  const ordered: OrderedTable[] = [];

  while (remaining.length > 0) {
    const isPending = (table: Table, key: ForeignKey) =>
      key.targetTableId !== table.id && !created.has(key.targetTableId);
    const ready = remaining.findIndex((table) => !table.foreignKeys.some((key) => isPending(table, key)));
    for (const table of remaining.splice(Math.max(ready, 0), 1)) {
      ordered.push({ table, deferred: table.foreignKeys.filter((key) => isPending(table, key)) });
      created.add(table.id);
    }
  }
  return ordered;
}
