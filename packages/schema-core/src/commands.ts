import { produce, type Draft } from "immer";
import { createColumnType, isSameType, typeFamily, type ColumnType } from "./data-types";
import type { Check, Column, ColumnSet, ForeignKey, Position, SchemaDocument, Table } from "./model";
import { singularize, uniqueName } from "./names";
import {
  allowedDefaultKinds,
  canAutoIncrement,
  findColumn,
  findTable,
  foreignKeyOf,
  isBareJunction,
  isUnique,
  junctionSides,
  type Cardinality,
} from "./queries";

/** Raised when a command is asked to do something the interface should have prevented. */
export class SchemaCommandError extends Error {
  override name = "SchemaCommandError";
}

/** Places a new junction table below the two tables it joins. */
const JUNCTION_OFFSET = 240;

type ColumnSetKind = "uniques" | "indexes";

export function createId(): string {
  return crypto.randomUUID();
}

function requireTable<T extends SchemaDocument>(document: T, tableId: string): T["tables"][number] {
  const table = findTable(document, tableId);
  if (!table) throw new SchemaCommandError(`Table ${tableId} does not exist`);
  return table;
}

function requireColumn(table: Table, columnId: string): Column {
  const column = findColumn(table, columnId);
  if (!column) throw new SchemaCommandError(`Column ${columnId} does not exist`);
  return column;
}

function createColumn(id: string, name: string, type: ColumnType): Column {
  return {
    id,
    name,
    type,
    nativeTypes: {},
    nullable: false,
    autoIncrement: false,
    default: null,
    description: "",
  };
}

function createTable(id: string, name: string): Table {
  return {
    id,
    name,
    description: "",
    isJunction: false,
    columns: [],
    primaryKey: [],
    uniques: [],
    indexes: [],
    foreignKeys: [],
    checks: [],
  };
}

function tableNames(document: SchemaDocument): string[] {
  return document.tables.map((table) => table.name);
}

function columnNames(table: Table): string[] {
  return table.columns.map((column) => column.name);
}

/** Restores the rules that tie column settings to keys and types after an edit. */
function normalizeColumns(table: Draft<Table>): void {
  for (const column of table.columns) {
    if (table.primaryKey.includes(column.id)) column.nullable = false;
    if (!canAutoIncrement(table, column)) column.autoIncrement = false;
    if (column.autoIncrement) column.default = null;
    if (column.default && !allowedDefaultKinds(column).includes(column.default.kind)) column.default = null;
  }
}

/** Foreign key columns always share the type of the column they reference. */
function propagateType(document: Draft<SchemaDocument>, tableId: string, columnId: string): void {
  const { type } = requireColumn(requireTable(document, tableId), columnId);
  for (const table of document.tables) {
    for (const key of table.foreignKeys) {
      if (key.targetTableId !== tableId) continue;
      for (const pair of key.columns) {
        if (pair.targetColumnId !== columnId) continue;
        const column = requireColumn(table, pair.columnId);
        if (isSameType(column.type, type)) continue;
        setColumnType(column, type);
        normalizeColumns(table);
        propagateType(document, table.id, column.id);
      }
    }
  }
}

function copyType(type: ColumnType): ColumnType {
  return type.name === "enum" ? { ...type, values: [...type.values] } : { ...type };
}

function setColumnType(column: Draft<Column>, type: ColumnType): void {
  if (column.default?.kind === "literal" && typeFamily(column.type) !== typeFamily(type))
    column.default = null;
  if (column.type.name !== type.name) column.nativeTypes = {};
  column.type = copyType(type);
}

function detachColumn(table: Draft<Table>, columnId: string): void {
  const withoutColumn = (sets: ColumnSet[]) =>
    sets
      .map((set) => ({ ...set, columnIds: set.columnIds.filter((id) => id !== columnId) }))
      .filter((set) => set.columnIds.length > 0);

  table.columns = table.columns.filter((column) => column.id !== columnId);
  table.primaryKey = table.primaryKey.filter((id) => id !== columnId);
  table.uniques = withoutColumn(table.uniques);
  table.indexes = withoutColumn(table.indexes);
  table.foreignKeys = table.foreignKeys.filter((key) =>
    key.columns.every((pair) => pair.columnId !== columnId),
  );
  normalizeColumns(table);
}

/** Adds a table with an auto-incrementing `id` column, which suits most designs. */
export function addTable(
  document: SchemaDocument,
  { id, name, position }: { id: string; name: string; position: Position },
): SchemaDocument {
  return produce(document, (draft) => {
    const table = createTable(id, uniqueName(name, tableNames(document)));
    const key = { ...createColumn(createId(), "id", createColumnType("bigint")), autoIncrement: true };
    table.columns.push(key);
    table.primaryKey.push(key.id);
    draft.tables.push(table);
    draft.layout[id] = position;
  });
}

export function updateTable(
  document: SchemaDocument,
  tableId: string,
  changes: Partial<Pick<Table, "name" | "description">>,
): SchemaDocument {
  return produce(document, (draft) => {
    Object.assign(requireTable(draft, tableId), changes);
  });
}

/** Removes tables together with every foreign key that points to them. */
export function removeTables(document: SchemaDocument, tableIds: readonly string[]): SchemaDocument {
  return produce(document, (draft) => {
    draft.tables = draft.tables.filter((table) => !tableIds.includes(table.id));
    for (const table of draft.tables) {
      table.foreignKeys = table.foreignKeys.filter((key) => !tableIds.includes(key.targetTableId));
    }
    for (const tableId of tableIds) delete draft.layout[tableId];
  });
}

export function moveTables(
  document: SchemaDocument,
  positions: Readonly<Record<string, Position>>,
): SchemaDocument {
  return produce(document, (draft) => {
    for (const [tableId, { x, y }] of Object.entries(positions)) {
      const position = draft.layout[tableId];
      if (!position) throw new SchemaCommandError(`Table ${tableId} does not exist`);
      position.x = x;
      position.y = y;
    }
  });
}

export function addColumn(
  document: SchemaDocument,
  tableId: string,
  { id, name }: { id: string; name: string },
): SchemaDocument {
  return produce(document, (draft) => {
    const table = requireTable(draft, tableId);
    table.columns.push(createColumn(id, uniqueName(name, columnNames(table)), createColumnType("varchar")));
  });
}

export function updateColumn(
  document: SchemaDocument,
  tableId: string,
  columnId: string,
  changes: Partial<Omit<Column, "id">>,
): SchemaDocument {
  return produce(document, (draft) => {
    const table = requireTable(draft, tableId);
    const column = requireColumn(table, columnId);
    const { type, ...settings } = changes;
    if (type) {
      if (foreignKeyOf(table, columnId)) {
        throw new SchemaCommandError("A foreign key column takes its type from the column it references");
      }
      setColumnType(column, type);
    }
    Object.assign(column, settings);
    normalizeColumns(table);
    if (type) propagateType(draft, tableId, columnId);
  });
}

export function moveColumn(
  document: SchemaDocument,
  tableId: string,
  columnId: string,
  offset: -1 | 1,
): SchemaDocument {
  return produce(document, (draft) => {
    const { columns } = requireTable(draft, tableId);
    const from = columns.findIndex((column) => column.id === columnId);
    const [column] = columns.splice(from, 1);
    if (!column) throw new SchemaCommandError(`Column ${columnId} does not exist`);
    columns.splice(Math.max(0, from + offset), 0, column);
  });
}

/** Removes a column and every key, index and relationship that depends on it. */
export function removeColumn(document: SchemaDocument, tableId: string, columnId: string): SchemaDocument {
  return produce(document, (draft) => {
    detachColumn(requireTable(draft, tableId), columnId);
    for (const table of draft.tables) {
      table.foreignKeys = table.foreignKeys.filter(
        (key) =>
          key.targetTableId !== tableId || key.columns.every((pair) => pair.targetColumnId !== columnId),
      );
    }
  });
}

export function setPrimaryKey(
  document: SchemaDocument,
  tableId: string,
  columnIds: readonly string[],
): SchemaDocument {
  return produce(document, (draft) => {
    const table = requireTable(draft, tableId);
    columnIds.forEach((columnId) => requireColumn(table, columnId));
    table.primaryKey = [...columnIds];
    normalizeColumns(table);
  });
}

export function setColumnUnique(
  document: SchemaDocument,
  tableId: string,
  columnId: string,
  unique: boolean,
): SchemaDocument {
  return produce(document, (draft) => {
    const table = requireTable(draft, tableId);
    requireColumn(table, columnId);
    setUnique(table, [columnId], unique);
  });
}

function setUnique(table: Draft<Table>, columnIds: string[], unique: boolean): void {
  const others = table.uniques.filter(
    (set) =>
      set.columnIds.length !== columnIds.length || !set.columnIds.every((id) => columnIds.includes(id)),
  );
  if (!unique) table.uniques = others;
  else if (others.length === table.uniques.length) table.uniques.push({ id: createId(), columnIds });
}

/** Adds or replaces a multi-column unique constraint or index. */
export function saveColumnSet(
  document: SchemaDocument,
  tableId: string,
  kind: ColumnSetKind,
  { id, columnIds }: ColumnSet,
): SchemaDocument {
  return produce(document, (draft) => {
    const table = requireTable(draft, tableId);
    columnIds.forEach((columnId) => requireColumn(table, columnId));
    if (columnIds.length === 0) throw new SchemaCommandError("An index needs at least one column");
    const existing = table[kind].find((set) => set.id === id);
    if (existing) existing.columnIds = [...columnIds];
    else table[kind].push({ id, columnIds: [...columnIds] });
  });
}

export function removeColumnSet(
  document: SchemaDocument,
  tableId: string,
  kind: ColumnSetKind,
  id: string,
): SchemaDocument {
  return produce(document, (draft) => {
    const table = requireTable(draft, tableId);
    table[kind] = table[kind].filter((set) => set.id !== id);
  });
}

/** Adds or replaces a rule that every row must satisfy. */
export function saveCheck(
  document: SchemaDocument,
  tableId: string,
  { id, expression }: Check,
): SchemaDocument {
  return produce(document, (draft) => {
    const { checks } = requireTable(draft, tableId);
    const existing = checks.find((check) => check.id === id);
    if (existing) existing.expression = expression;
    else checks.push({ id, expression });
  });
}

export function removeCheck(document: SchemaDocument, tableId: string, id: string): SchemaDocument {
  return produce(document, (draft) => {
    const table = requireTable(draft, tableId);
    table.checks = table.checks.filter((check) => check.id !== id);
  });
}

export interface RelationshipRequest {
  /** Identifies the new foreign key, or the new junction table for many-to-many. */
  id: string;
  /** The table whose primary key is referenced. For many-to-many, either side. */
  parentTableId: string;
  childTableId: string;
  cardinality: Cardinality;
}

/** Adds columns to `child` that reference the primary key of `parent`. */
function addReference(
  child: Draft<Table>,
  parent: Table,
  id: string,
  onDelete: ForeignKey["onDelete"],
): string[] {
  if (parent.primaryKey.length === 0) {
    throw new SchemaCommandError(`Table ${parent.id} needs a primary key before it can be referenced`);
  }
  const isSelfReference = child.id === parent.id;
  const prefix = isSelfReference ? "parent" : singularize(parent.name);
  const pairs = parent.primaryKey.map((targetColumnId) => {
    const target = requireColumn(parent, targetColumnId);
    const name = uniqueName(`${prefix}_${target.name}`, columnNames(child));
    const column = createColumn(createId(), name, copyType(target.type));
    column.nullable = isSelfReference;
    child.columns.push(column);
    return { columnId: column.id, targetColumnId };
  });
  child.foreignKeys.push({ id, targetTableId: parent.id, columns: pairs, onDelete, onUpdate: "noAction" });
  return pairs.map((pair) => pair.columnId);
}

function addJunction(draft: Draft<SchemaDocument>, { id, parentTableId, childTableId }: RelationshipRequest) {
  const first = requireTable(draft, parentTableId);
  const second = requireTable(draft, childTableId);
  const junction = createTable(
    id,
    uniqueName(`${singularize(first.name)}_${second.name}`, tableNames(draft)),
  );
  junction.isJunction = true;
  junction.primaryKey = [
    ...addReference(junction, first, createId(), "cascade"),
    ...addReference(junction, second, createId(), "cascade"),
  ];
  draft.tables.push(junction);

  const from = draft.layout[parentTableId] ?? { x: 0, y: 0 };
  const to = draft.layout[childTableId] ?? from;
  draft.layout[id] = { x: (from.x + to.x) / 2, y: Math.max(from.y, to.y) + JUNCTION_OFFSET };
}

export function connectTables(document: SchemaDocument, request: RelationshipRequest): SchemaDocument {
  return produce(document, (draft) => {
    if (request.cardinality === "manyToMany") {
      addJunction(draft, request);
      return;
    }
    const child = requireTable(draft, request.childTableId);
    const parent = requireTable(draft, request.parentTableId);
    const columnIds = addReference(child, parent, request.id, "noAction");
    if (request.cardinality === "oneToOne") setUnique(child, columnIds, true);
  });
}

/** Makes an existing column reference a unique column of another table. */
export function referenceColumn(
  document: SchemaDocument,
  tableId: string,
  columnId: string,
  target: { id: string; tableId: string; columnId: string },
): SchemaDocument {
  return produce(document, (draft) => {
    const table = requireTable(draft, tableId);
    const targetTable = requireTable(draft, target.tableId);
    const targetColumn = requireColumn(targetTable, target.columnId);
    if (foreignKeyOf(table, columnId)) throw new SchemaCommandError("The column already has a foreign key");
    if (tableId === target.tableId && columnId === target.columnId) {
      throw new SchemaCommandError("A column cannot reference itself");
    }
    if (!isUnique(targetTable, [target.columnId])) {
      throw new SchemaCommandError("A foreign key must reference a unique column");
    }
    if (dependsOn(document, targetTable.id, targetColumn.id, tableId, columnId)) {
      throw new SchemaCommandError("Foreign keys cannot take their type from each other");
    }
    table.foreignKeys.push({
      id: target.id,
      targetTableId: target.tableId,
      columns: [{ columnId, targetColumnId: target.columnId }],
      onDelete: "noAction",
      onUpdate: "noAction",
    });
    setColumnType(requireColumn(table, columnId), targetColumn.type);
    normalizeColumns(table);
    propagateType(draft, tableId, columnId);
  });
}

/** True when a column's type ultimately comes from the given source column. */
export function dependsOn(
  document: SchemaDocument,
  tableId: string,
  columnId: string,
  sourceTableId: string,
  sourceColumnId: string,
): boolean {
  if (tableId === sourceTableId && columnId === sourceColumnId) return true;
  const table = requireTable(document, tableId);
  return table.foreignKeys.some((key) =>
    key.columns.some(
      (pair) =>
        pair.columnId === columnId &&
        dependsOn(document, key.targetTableId, pair.targetColumnId, sourceTableId, sourceColumnId),
    ),
  );
}

function requireForeignKey(table: Table, foreignKeyId: string): ForeignKey {
  const key = table.foreignKeys.find((candidate) => candidate.id === foreignKeyId);
  if (!key) throw new SchemaCommandError(`Foreign key ${foreignKeyId} does not exist`);
  return key;
}

export function updateForeignKey(
  document: SchemaDocument,
  tableId: string,
  foreignKeyId: string,
  changes: Partial<Pick<ForeignKey, "onDelete" | "onUpdate">>,
): SchemaDocument {
  return produce(document, (draft) => {
    Object.assign(requireForeignKey(requireTable(draft, tableId), foreignKeyId), changes);
  });
}

/** Removes the constraint and keeps its columns, which may already hold data in a real database. */
export function removeForeignKey(
  document: SchemaDocument,
  tableId: string,
  foreignKeyId: string,
): SchemaDocument {
  return produce(document, (draft) => {
    const table = requireTable(draft, tableId);
    requireForeignKey(table, foreignKeyId);
    table.foreignKeys = table.foreignKeys.filter((key) => key.id !== foreignKeyId);
    normalizeColumns(table);
  });
}

/**
 * Changes how many rows a relationship allows on each side. Switching to or from many-to-many
 * replaces the foreign key columns with a junction table, or the reverse; `newId` names the result.
 */
export function setCardinality(
  document: SchemaDocument,
  tableId: string,
  foreignKeyId: string,
  cardinality: Cardinality,
  newId: string,
): SchemaDocument {
  const table = requireTable(document, tableId);
  const foreignKey = requireForeignKey(table, foreignKeyId);
  const sides = junctionSides(table);

  if (sides) {
    if (cardinality === "manyToMany") return document;
    if (!isBareJunction(table)) throw new SchemaCommandError("The junction table has columns of its own");
    const [parent, child] = sides;
    return connectTables(removeTables(document, [tableId]), {
      id: newId,
      parentTableId: parent.targetTableId,
      childTableId: child.targetTableId,
      cardinality,
    });
  }

  const columnIds = foreignKey.columns.map((pair) => pair.columnId);
  if (cardinality === "manyToMany") {
    const withoutColumns = columnIds.reduce((current, id) => removeColumn(current, tableId, id), document);
    return connectTables(withoutColumns, {
      id: newId,
      parentTableId: foreignKey.targetTableId,
      childTableId: tableId,
      cardinality,
    });
  }
  if (cardinality === "oneToMany" && isKeyedByForeignKey(table, foreignKey)) {
    throw new SchemaCommandError("The foreign key is also the primary key, so each row can appear only once");
  }
  return produce(document, (draft) => {
    setUnique(requireTable(draft, tableId), columnIds, cardinality === "oneToOne");
  });
}

/** True when the foreign key columns are exactly the primary key, which forces one-to-one. */
export function isKeyedByForeignKey(table: Table, foreignKey: ForeignKey): boolean {
  return (
    table.primaryKey.length === foreignKey.columns.length &&
    foreignKey.columns.every((pair) => table.primaryKey.includes(pair.columnId))
  );
}
