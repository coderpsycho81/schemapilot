import {
  findColumn,
  findTable,
  foreignKeyOf,
  validateSchema,
  type Column,
  type Dialect,
  type ForeignKey,
  type ReferentialAction,
  type SchemaDocument,
  type SchemaIssue,
  type Table,
} from "@schemapilot/schema-core";
import { ADAPTERS } from "./dialects";
import type { DialectAdapter, DialectIssue, SqlNote, SqlNoteCode } from "./dialects/dialect";
import { createNameAllocator, quoteName } from "./names";
import { orderTables } from "./table-order";
import { resolveTypeSource } from "./type-source";

export type SqlIssue = SchemaIssue | DialectIssue;

export type GeneratedSql =
  | { status: "ready"; sql: string; notes: SqlNote[] }
  /** The schema would be rejected by the database, so no SQL is offered. */
  | { status: "blocked"; issues: SqlIssue[] };

const ACTIONS: Record<Exclude<ReferentialAction, "noAction">, string> = {
  restrict: "RESTRICT",
  cascade: "CASCADE",
  setNull: "SET NULL",
};

interface TableEntry {
  sql: string;
  description?: string;
}

class SqlWriter {
  private readonly allocateName: ReturnType<typeof createNameAllocator>;
  private readonly enumTypes = new Map<Column, string>();

  constructor(
    private readonly document: SchemaDocument,
    private readonly dialect: DialectAdapter,
  ) {
    this.allocateName = createNameAllocator(document.tables.map((table) => table.name));
  }

  write(): string {
    const tables = orderTables(this.document.tables);
    const statements = [
      ...(this.dialect.name === "sqlite" && this.document.tables.some((table) => table.foreignKeys.length > 0)
        ? ["PRAGMA foreign_keys = ON;"]
        : []),
      ...this.createEnumTypes(),
      ...tables.map(({ table, deferred }) => this.createTable(table, deferred)),
      ...tables.flatMap(({ table, deferred }) => this.addDeferredKeys(table, deferred)),
      ...tables.flatMap(({ table }) => this.createIndexes(table)),
      ...tables.flatMap(({ table }) => this.commentStatements(table)),
    ];
    return statements.length > 0 ? `${statements.join("\n\n")}\n` : "";
  }

  private quote(name: string): string {
    return quoteName(name, this.dialect.identifierQuote);
  }

  private columnNames(table: Table, columnIds: readonly string[]): string[] {
    return columnIds.map((columnId) => findColumn(table, columnId)?.name ?? "");
  }

  private columnList(table: Table, columnIds: readonly string[]): string {
    return `(${this.columnNames(table, columnIds)
      .map((name) => this.quote(name))
      .join(", ")})`;
  }

  private createEnumTypes(): string[] {
    if (!this.dialect.hasEnumTypes) return [];
    return this.document.tables.flatMap((table) =>
      table.columns.flatMap((column) => {
        const { type, nativeTypes } = column;
        if (type.name !== "enum" || nativeTypes[this.dialect.name] || foreignKeyOf(table, column.id))
          return [];
        const name = this.quote(this.allocateName([table.name, column.name]));
        this.enumTypes.set(column, name);
        const values = type.values.map((value) => this.dialect.quoteText(value)).join(", ");
        return [`CREATE TYPE ${name} AS ENUM (${values});`];
      }),
    );
  }

  private typeOf(table: Table, column: Column): string {
    const source = resolveTypeSource(this.document, table, column).column;
    return (
      source.nativeTypes[this.dialect.name] ??
      this.dialect.typeName(source.type, this.enumTypes.get(source) ?? "")
    );
  }

  private defaultOf({ type, default: value }: Column): string | null {
    switch (value?.kind) {
      case undefined:
        return null;
      case "literal":
        return this.dialect.literal(type, value.value);
      case "expression":
        return `(${value.sql.trim()})`;
      case "uuid":
        return this.dialect.randomUuid;
      case "now":
        return type.name === "date" || type.name === "time" || type.name === "timestamp"
          ? this.dialect.now[type.name]
          : this.dialect.now.timestamptz;
    }
  }

  private defineColumn(table: Table, column: Column): TableEntry {
    const name = this.quote(column.name);
    const type = this.typeOf(table, column);
    const parts = [name];
    if (column.autoIncrement) {
      parts.push(this.dialect.autoIncrementKey(type));
    } else {
      const defaultValue = this.defaultOf(column);
      const isKey = table.primaryKey.length === 1 && table.primaryKey[0] === column.id;
      const isUnique = table.uniques.some(
        (set) => set.columnIds.length === 1 && set.columnIds[0] === column.id,
      );
      const check = foreignKeyOf(table, column.id) ? null : this.dialect.typeCheck(column.type, name);
      parts.push(type);
      if (!column.nullable) parts.push("NOT NULL");
      else if (this.dialect.name === "mysql") parts.push("NULL");
      if (defaultValue) parts.push(`DEFAULT ${defaultValue}`);
      if (isKey) parts.push("PRIMARY KEY");
      else if (isUnique) parts.push("UNIQUE");
      if (check) parts.push(`CHECK (${check})`);
    }
    if (column.description && this.dialect.comments === "inline") {
      parts.push(`COMMENT ${this.dialect.quoteText(toSingleLine(column.description))}`);
    }
    return { sql: parts.join(" "), description: column.description };
  }

  private createTable(table: Table, deferred: readonly ForeignKey[]): string {
    const inlineKeys = this.dialect.canAddConstraints
      ? table.foreignKeys.filter((key) => !deferred.includes(key))
      : table.foreignKeys;
    const entries: TableEntry[] = [
      ...table.columns.map((column) => this.defineColumn(table, column)),
      ...(table.primaryKey.length > 1
        ? [{ sql: `PRIMARY KEY ${this.columnList(table, table.primaryKey)}` }]
        : []),
      ...table.uniques
        .filter((set) => set.columnIds.length > 1)
        .map((set) => ({ sql: `UNIQUE ${this.columnList(table, set.columnIds)}` })),
      ...table.checks.map(({ expression }) => {
        const name = this.quote(this.allocateName([table.name], "_check"));
        return { sql: `CONSTRAINT ${name} CHECK (${expression.trim()})` };
      }),
      ...inlineKeys.map((key) => ({ sql: this.foreignKey(table, key) })),
    ];
    const lines = entries.map(({ sql, description }, index) => {
      const comment = this.lineComment(description, "  ");
      return `${comment}  ${sql}${index < entries.length - 1 ? "," : ""}`;
    });
    const tableComment =
      table.description && this.dialect.comments === "inline"
        ? ` COMMENT = ${this.dialect.quoteText(toSingleLine(table.description))}`
        : "";
    return `${this.lineComment(table.description)}CREATE TABLE ${this.quote(table.name)} (\n${lines.join("\n")}\n)${tableComment};`;
  }

  private lineComment(description = "", indent = ""): string {
    if (this.dialect.comments !== "line" || !description) return "";
    return `${indent}-- ${toSingleLine(description)}\n`;
  }

  /** Lists columns in the order of the referenced key, which MySQL requires. */
  private foreignKey(table: Table, key: ForeignKey): string {
    const target = findTable(this.document, key.targetTableId);
    if (!target) throw new Error(`Foreign key ${key.id} refers to a missing table`);
    const targetIds = key.columns.map((pair) => pair.targetColumnId);
    const targetKey =
      [target.primaryKey, ...target.uniques.map((set) => set.columnIds)].find(
        (ids) => ids.length === targetIds.length && ids.every((id) => targetIds.includes(id)),
      ) ?? targetIds;
    const pairs = targetKey.flatMap((id) => key.columns.filter((pair) => pair.targetColumnId === id));
    const columnIds = pairs.map((pair) => pair.columnId);
    const name = this.allocateName([table.name, ...this.columnNames(table, columnIds)], "_fkey");
    return [
      `CONSTRAINT ${this.quote(name)} FOREIGN KEY ${this.columnList(table, columnIds)}`,
      `REFERENCES ${this.quote(target.name)} ${this.columnList(target, targetKey)}`,
      ...(key.onDelete === "noAction" ? [] : [`ON DELETE ${ACTIONS[key.onDelete]}`]),
      ...(key.onUpdate === "noAction" ? [] : [`ON UPDATE ${ACTIONS[key.onUpdate]}`]),
    ].join(" ");
  }

  private addDeferredKeys(table: Table, deferred: readonly ForeignKey[]): string[] {
    if (!this.dialect.canAddConstraints) return [];
    return deferred.map(
      (key) => `ALTER TABLE ${this.quote(table.name)}\n  ADD ${this.foreignKey(table, key)};`,
    );
  }

  private createIndexes(table: Table): string[] {
    return table.indexes.map(({ columnIds }) => {
      const name = this.allocateName([table.name, ...this.columnNames(table, columnIds)], "_idx");
      return `CREATE INDEX ${this.quote(name)} ON ${this.quote(table.name)} ${this.columnList(table, columnIds)};`;
    });
  }

  private commentStatements(table: Table): string[] {
    if (this.dialect.comments !== "statement") return [];
    const comment = (target: string, text: string) =>
      `COMMENT ON ${target} IS ${this.dialect.quoteText(toSingleLine(text))};`;
    const tableName = this.quote(table.name);
    return [
      ...(table.description ? [comment(`TABLE ${tableName}`, table.description)] : []),
      ...table.columns
        .filter((column) => column.description)
        .map((column) => comment(`COLUMN ${tableName}.${this.quote(column.name)}`, column.description)),
    ];
  }
}

function toSingleLine(text: string): string {
  return text.replace(/[\p{Cc}\u2028\u2029]+/gu, " ").trim();
}

function collectNotes(document: SchemaDocument, dialect: DialectAdapter): SqlNote[] {
  const notes = new Map<SqlNoteCode, SqlNote>();
  if (dialect.name === "sqlite" && document.tables.some((table) => table.foreignKeys.length > 0)) {
    notes.set("sqliteForeignKeysOff", { code: "sqliteForeignKeysOff", columns: [] });
  }
  for (const table of document.tables) {
    for (const column of table.columns) {
      const code = dialect.noteFor(resolveTypeSource(document, table, column).column);
      if (!code) continue;
      const note = notes.get(code) ?? { code, columns: [] };
      note.columns.push({ tableId: table.id, columnId: column.id });
      notes.set(code, note);
    }
  }
  return [...notes.values()];
}

/** Writes the statements that create a schema. The same schema and dialect always give the same text. */
export function generateSql(document: SchemaDocument, dialect: Dialect): GeneratedSql {
  const adapter = ADAPTERS[dialect];
  const issues = [...validateSchema(document), ...adapter.inspect(document)];
  if (issues.length > 0) return { status: "blocked", issues };
  return {
    status: "ready",
    sql: new SqlWriter(document, adapter).write(),
    notes: collectNotes(document, adapter),
  };
}
