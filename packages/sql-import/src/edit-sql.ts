import {
  canAutoIncrement,
  isSameType,
  type Column,
  type Dialect,
  type ForeignKey,
  type SchemaDocument,
  type Table,
} from "@schemapilot/schema-core";
import { generateSql } from "@schemapilot/sql-engine";
import { parseSql } from "./parse-sql";
import type { ImportReport } from "./report";

export type ColumnAspect = "type" | "nullable" | "default" | "autoIncrement" | "description";
export type TableAspect =
  "description" | "columnOrder" | "primaryKey" | "uniques" | "indexes" | "foreignKeys" | "checks";

export type SchemaChange =
  | { kind: "tableAdded" | "tableRemoved"; table: string }
  | { kind: "tableRenamed"; table: string; from: string }
  | { kind: "tableChanged"; table: string; aspects: TableAspect[] }
  | { kind: "columnAdded" | "columnRemoved"; table: string; column: string }
  | { kind: "columnRenamed"; table: string; column: string; from: string }
  | { kind: "columnChanged"; table: string; column: string; aspects: ColumnAspect[] };

export interface SqlEdit {
  /** New tables are at the origin of the canvas and still need a position. */
  document: SchemaDocument;
  addedTableIds: string[];
  changes: SchemaChange[];
  reports: ImportReport[];
}

/** One table as it was generated, as it was edited, and as the design holds it. */
interface TableMatch {
  before: Table;
  after: Table;
  current: Table;
}

function isEqual(a: unknown, b: unknown): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}

/** Pairs items by name. Items left over at the same place count as renamed when `isRename` agrees. */
function pairByName<T extends { name: string }>(
  before: readonly T[],
  after: readonly T[],
  isRename: (before: T, after: T) => boolean,
): Map<T, T> {
  const pairs = new Map<T, T>();
  for (const item of after) {
    const match = before.find(({ name }) => name === item.name);
    if (match) pairs.set(item, match);
  }
  const matched = new Set(pairs.values());
  for (const item of after) {
    if (pairs.has(item)) continue;
    const match = before.find((candidate) => !matched.has(candidate) && isRename(candidate, item));
    if (!match) continue;
    pairs.set(item, match);
    matched.add(match);
  }
  return pairs;
}

function haveSameColumns(a: Table, b: Table): boolean {
  return isEqual(
    a.columns.map(({ name }) => name),
    b.columns.map(({ name }) => name),
  );
}

class SchemaEditor {
  readonly changes: SchemaChange[] = [];
  readonly addedTableIds: string[] = [];
  /** Maps the ids of both parsed versions to the ids in the design. */
  private readonly ids = new Map<string, string>();
  private readonly matches = new Map<Table, TableMatch>();

  constructor(
    private readonly current: SchemaDocument,
    private readonly before: SchemaDocument,
    private readonly after: SchemaDocument,
    private readonly dialect: Dialect,
  ) {
    this.matchTables();
  }

  apply(): SchemaDocument {
    if (this.current.tables.length === 0) {
      this.addedTableIds.push(...this.after.tables.map(({ id }) => id));
      this.changes.push(
        ...this.after.tables.map(({ name }) => ({ kind: "tableAdded" as const, table: name })),
      );
      return this.after;
    }
    const edited = new Map<string, Table>();
    for (const match of this.matches.values()) edited.set(match.current.id, this.editTable(match));

    const kept = this.current.tables.flatMap((table) => {
      const result = edited.get(table.id);
      if (!result) this.changes.push({ kind: "tableRemoved", table: table.name });
      return result ? [result] : [];
    });
    const added = this.after.tables
      .filter((table) => !this.matches.has(table))
      .map((table) => {
        this.changes.push({ kind: "tableAdded", table: table.name });
        this.addedTableIds.push(table.id);
        return { ...table, foreignKeys: table.foreignKeys.map((key) => this.mapForeignKey(key)) };
      });
    if (this.changes.length === 0) return this.current;

    const tables = [...kept, ...added];
    return {
      tables,
      layout: Object.fromEntries(tables.map(({ id }) => [id, this.current.layout[id] ?? { x: 0, y: 0 }])),
    };
  }

  private idOf(id: string): string {
    return this.ids.get(id) ?? id;
  }

  private matchTables(): void {
    const currentByName = new Map(this.current.tables.map((table) => [table.name, table]));
    const pairs = pairByName(this.before.tables, this.after.tables, haveSameColumns);
    for (const before of this.before.tables) {
      const current = currentByName.get(before.name);
      if (!current) throw new Error(`Table ${before.name} changed its name in the generated SQL`);
      this.ids.set(before.id, current.id);
      before.columns.forEach((column, index) =>
        this.ids.set(column.id, current.columns[index]?.id ?? column.id),
      );
    }
    for (const after of this.after.tables) {
      const before = pairs.get(after);
      const current = before && currentByName.get(before.name);
      if (!before || !current) continue;
      this.matches.set(after, { before, after, current });
      this.ids.set(after.id, current.id);
      const isRename = (old: Column, column: Column) =>
        before.columns.indexOf(old) === after.columns.indexOf(column) && isSameType(old.type, column.type);
      for (const [column, old] of pairByName(before.columns, after.columns, isRename)) {
        this.ids.set(column.id, this.idOf(old.id));
      }
    }
  }

  private mapForeignKey(key: ForeignKey): ForeignKey {
    const columns = key.columns.map(({ columnId, targetColumnId }) => ({
      columnId: this.idOf(columnId),
      targetColumnId: this.idOf(targetColumnId),
    }));
    return { ...key, targetTableId: this.idOf(key.targetTableId), columns };
  }

  private editTable({ before, after, current }: TableMatch): Table {
    const aspects: TableAspect[] = [];
    const columns = this.editColumns(before, after, current);
    const columnIds = new Set(columns.map(({ id }) => id));
    const remaining = current.columns.filter(({ id }) => columnIds.has(id)).map(({ id }) => id);
    const kept = columns.filter(({ id }) => remaining.includes(id)).map(({ id }) => id);
    if (!isEqual(remaining, kept)) aspects.push("columnOrder");

    /** Keeps the design's own value unless the edit changed what the SQL says about it. */
    const choose = <T>(
      aspect: TableAspect,
      describe: (table: Table) => unknown,
      value: T,
      edited: () => T,
    ): T => {
      if (isEqual(describe(before), describe(after))) return value;
      aspects.push(aspect);
      return edited();
    };
    const mapIds = (ids: readonly string[]) => ids.map((id) => this.idOf(id));
    const editSets = (kind: "uniques" | "indexes") =>
      choose(
        kind,
        (table) => table[kind].map((set) => mapIds(set.columnIds)).sort(),
        current[kind],
        () =>
          after[kind].map((set) => {
            const ids = mapIds(set.columnIds);
            return (
              current[kind].find((existing) => isEqual(existing.columnIds, ids)) ?? { ...set, columnIds: ids }
            );
          }),
      );

    const table: Table = {
      ...current,
      name: before.name === after.name ? current.name : after.name,
      columns,
      description: choose(
        "description",
        (side) => side.description,
        current.description,
        () => after.description,
      ),
      primaryKey: choose(
        "primaryKey",
        (side) => mapIds(side.primaryKey),
        current.primaryKey,
        () => mapIds(after.primaryKey),
      ),
      uniques: editSets("uniques"),
      indexes: editSets("indexes"),
      foreignKeys: choose(
        "foreignKeys",
        (side) => side.foreignKeys.map((key) => this.describeForeignKey(this.mapForeignKey(key))).sort(),
        current.foreignKeys,
        () => after.foreignKeys.map((key) => this.editForeignKey(this.mapForeignKey(key), current)),
      ),
      checks: choose(
        "checks",
        (side) => side.checks.map(({ expression }) => expression),
        current.checks,
        () =>
          after.checks.map(
            (check) => current.checks.find(({ expression }) => expression === check.expression) ?? check,
          ),
      ),
    };
    table.isJunction = after.isJunction && (current.isJunction || !before.isJunction);
    for (const column of table.columns) {
      if (column.autoIncrement && !canAutoIncrement(table, column)) column.autoIncrement = false;
    }

    if (table.name !== current.name)
      this.changes.push({ kind: "tableRenamed", table: table.name, from: current.name });
    if (aspects.length > 0) this.changes.push({ kind: "tableChanged", table: table.name, aspects });
    return table;
  }

  private describeForeignKey({ targetTableId, columns, onDelete, onUpdate }: ForeignKey): string {
    const pairs = columns.map((pair) => `${pair.columnId}>${pair.targetColumnId}`).sort();
    return JSON.stringify([targetTableId, pairs, onDelete, onUpdate]);
  }

  private editForeignKey(key: ForeignKey, current: Table): ForeignKey {
    const { onDelete, onUpdate } = key;
    const withActions = (candidate: ForeignKey) =>
      this.describeForeignKey({ ...candidate, onDelete, onUpdate });
    const existing = current.foreignKeys.find((candidate) => withActions(candidate) === withActions(key));
    return existing ? { ...existing, onDelete, onUpdate } : key;
  }

  private editColumns(before: Table, after: Table, current: Table): Column[] {
    const oldById = new Map(before.columns.map((column) => [this.idOf(column.id), column]));
    const currentById = new Map(current.columns.map((column) => [column.id, column]));
    const columns = after.columns.map((column) => {
      const id = this.idOf(column.id);
      const old = oldById.get(id);
      const existing = currentById.get(id);
      if (old && existing) return this.editColumn(after.name, old, column, existing);
      this.changes.push({ kind: "columnAdded", table: after.name, column: column.name });
      return column;
    });
    const remaining = new Set(columns.map(({ id }) => id));
    for (const { id, name } of current.columns) {
      if (!remaining.has(id)) this.changes.push({ kind: "columnRemoved", table: after.name, column: name });
    }
    return columns;
  }

  private editColumn(table: string, before: Column, after: Column, current: Column): Column {
    const aspects: ColumnAspect[] = [];
    const column: Column = { ...current };
    const native = after.nativeTypes[this.dialect];
    if (!isSameType(before.type, after.type)) {
      column.type = after.type;
      column.nativeTypes = after.nativeTypes;
      aspects.push("type");
    } else if (before.nativeTypes[this.dialect] !== native) {
      column.nativeTypes = { ...current.nativeTypes, ...after.nativeTypes };
      if (!native) delete column.nativeTypes[this.dialect];
      aspects.push("type");
    }
    if (!isEqual(before.default, after.default)) {
      column.default = after.default;
      aspects.push("default");
    }
    for (const aspect of ["nullable", "autoIncrement", "description"] as const) {
      if (before[aspect] === after[aspect]) continue;
      Object.assign(column, { [aspect]: after[aspect] });
      aspects.push(aspect);
    }
    if (before.name !== after.name) {
      column.name = after.name;
      this.changes.push({ kind: "columnRenamed", table, column: after.name, from: current.name });
    }
    if (aspects.length > 0) this.changes.push({ kind: "columnChanged", table, column: after.name, aspects });
    return column;
  }
}

/**
 * Applies an edited version of a design's generated SQL to the design. Everything the edit left alone
 * stays as it is, including details that this database cannot express. Returns null when the design
 * has no SQL to compare with.
 */
export function editWithSql(document: SchemaDocument, sql: string, dialect: Dialect): SqlEdit | null {
  const generated = generateSql(document, dialect);
  if (generated.status === "blocked") return null;
  const before = parseSql(generated.sql, dialect);
  const { document: after, reports } = parseSql(sql, dialect);
  const editor = new SchemaEditor(document, before.document, after, dialect);
  return { document: editor.apply(), addedTableIds: editor.addedTableIds, changes: editor.changes, reports };
}
