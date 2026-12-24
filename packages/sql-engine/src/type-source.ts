import {
  findColumn,
  findTable,
  foreignKeyOf,
  type Column,
  type SchemaDocument,
  type Table,
} from "@schemapilot/schema-core";

interface TypeSource {
  table: Table;
  column: Column;
}

/** Follows foreign keys to the column that decides the type, since both ends must match exactly. */
export function resolveTypeSource(document: SchemaDocument, table: Table, column: Column): TypeSource {
  const visited = new Set<Column>();
  let source: TypeSource = { table, column };
  while (!visited.has(source.column)) {
    visited.add(source.column);
    const key = foreignKeyOf(source.table, source.column.id);
    const pair = key?.columns.find(({ columnId }) => columnId === source.column.id);
    const target = key && findTable(document, key.targetTableId);
    const targetColumn = target && pair && findColumn(target, pair.targetColumnId);
    if (!targetColumn) break;
    source = { table: target, column: targetColumn };
  }
  return source;
}
