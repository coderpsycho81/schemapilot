import {
  addColumn,
  addTable,
  connectTables,
  createColumnType,
  EMPTY_DOCUMENT,
  findTable,
  foreignKeyCardinality,
  junctionSides,
  setPrimaryKey,
  updateColumn,
  type Cardinality,
  type Column,
  type ColumnTypeName,
  type Position,
  type SchemaDocument,
} from "@schemapilot/schema-core";
import type { EditorStore } from "@/features/editor/editor-store";

interface PracticeTable {
  at: Position;
  columns: Record<string, ColumnTypeName>;
}

/** Tables and columns in lessons use readable ids, so tasks can refer to them after a rename. */
export function columnId(tableId: string, name: string): string {
  return `${tableId}.${name}`;
}

export function addNamedColumn(
  document: SchemaDocument,
  tableId: string,
  name: string,
  type: ColumnTypeName,
): SchemaDocument {
  const id = columnId(tableId, name);
  if (getColumn(document, tableId, name)) throw new Error(`${id} was added before`);
  return updateColumn(addColumn(document, tableId, { id, name }), tableId, id, {
    type: createColumnType(type),
  });
}

export function createDesign(tables: Record<string, PracticeTable>): SchemaDocument {
  return Object.entries(tables).reduce(
    (document, [id, { at, columns }]) =>
      Object.entries(columns).reduce(
        (current, [name, type]) => addNamedColumn(current, id, name, type),
        addTable(document, { id, name: id, position: at }),
      ),
    EMPTY_DOCUMENT,
  );
}

function connectionId(parentTableId: string, childTableId: string): string {
  return `${parentTableId}-${childTableId}`;
}

function isIdUsed(document: SchemaDocument, id: string): boolean {
  return document.tables.some((table) => table.id === id || table.foreignKeys.some((key) => key.id === id));
}

export function connect(
  document: SchemaDocument,
  parentTableId: string,
  childTableId: string,
  cardinality: Cardinality = "oneToMany",
): SchemaDocument {
  const id = connectionId(parentTableId, childTableId);
  if (isIdUsed(document, id)) throw new Error(`${id} was connected before`);
  return connectTables(document, { id, parentTableId, childTableId, cardinality });
}

export function withoutPrimaryKey(document: SchemaDocument, tableId: string): SchemaDocument {
  return setPrimaryKey(document, tableId, []);
}

export function getColumn(document: SchemaDocument, tableId: string, name: string): Column | undefined {
  return findTable(document, tableId)?.columns.find((column) => column.id === columnId(tableId, name));
}

/** Whether two tables are connected in this way, in either direction where that makes no difference. */
export function isConnected(
  document: SchemaDocument,
  parentTableId: string,
  childTableId: string,
  cardinality: Cardinality,
): boolean {
  if (cardinality === "manyToMany") {
    return document.tables.some((table) => {
      const targets = junctionSides(table)?.map((key) => key.targetTableId) ?? [];
      return targets.includes(parentTableId) && targets.includes(childTableId);
    });
  }
  const refersTo = (from: string, to: string) => {
    const table = findTable(document, from);
    return table?.foreignKeys.some(
      (key) => key.targetTableId === to && foreignKeyCardinality(table, key) === cardinality,
    );
  };
  const isReversed = cardinality === "oneToOne" && refersTo(parentTableId, childTableId);
  return refersTo(childTableId, parentTableId) === true || isReversed === true;
}

export function edit(change: (document: SchemaDocument) => SchemaDocument): (store: EditorStore) => void {
  return (store) => store.getState().edit(change);
}

export function selectTable(tableId: string): (store: EditorStore) => void {
  return (store) => store.getState().select({ kind: "tables", tableIds: [tableId] });
}

/** Selects a relationship made by `connect`, or the junction table for many to many. */
export function selectConnection(parentTableId: string, childTableId: string): (store: EditorStore) => void {
  return (store) => {
    const { document, select } = store.getState();
    const id = connectionId(parentTableId, childTableId);
    if (findTable(document, id)) select({ kind: "tables", tableIds: [id] });
    else select({ kind: "relationship", tableId: childTableId, foreignKeyId: id });
  };
}
