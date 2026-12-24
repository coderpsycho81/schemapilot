import type { ColumnType } from "@schemapilot/schema-core";
import { quoteStandardText, standardLiteral, type ColumnNoteCode, type DialectAdapter } from "./dialect";

/** SQLite has no UUID function, so this assembles a version 4 UUID from random bytes. */
const RANDOM_UUID = [
  "(lower(hex(randomblob(4)) || '-' || hex(randomblob(2)) || '-4' || substr(hex(randomblob(2)), 2) || '-'",
  "substr('89AB', 1 + (random() & 3), 1) || substr(hex(randomblob(2)), 2) || '-' || hex(randomblob(6))))",
].join(" || ");

function typeName(type: ColumnType): string {
  switch (type.name) {
    case "smallint":
    case "integer":
    case "bigint":
    case "boolean":
      return "INTEGER";
    case "decimal":
      return "NUMERIC";
    case "real":
    case "double":
      return "REAL";
    case "binary":
      return "BLOB";
    default:
      return "TEXT";
  }
}

function typeCheck(type: ColumnType, column: string): string | null {
  if (type.name === "boolean") return `${column} IN (0, 1)`;
  if (type.name === "enum") return `${column} IN (${type.values.map(quoteStandardText).join(", ")})`;
  return null;
}

function noteForType(type: ColumnType): ColumnNoteCode | null {
  switch (type.name) {
    case "varchar":
    case "char":
      return "sqliteLengthNotEnforced";
    case "decimal":
      return "sqliteDecimalInexact";
    case "date":
    case "time":
    case "timestamp":
    case "timestamptz":
    case "uuid":
    case "json":
      return "sqliteStoredAsText";
    default:
      return null;
  }
}

export const sqlite: DialectAdapter = {
  name: "sqlite",
  identifierQuote: '"',
  quoteText: quoteStandardText,
  typeName,
  hasEnumTypes: false,
  /** SQLite numbers rows automatically only when the type is exactly INTEGER. */
  autoIncrementKey: () => "INTEGER PRIMARY KEY AUTOINCREMENT",
  now: {
    date: "CURRENT_DATE",
    time: "CURRENT_TIME",
    timestamp: "CURRENT_TIMESTAMP",
    timestamptz: "CURRENT_TIMESTAMP",
  },
  randomUuid: RANDOM_UUID,
  literal: (type, value) => standardLiteral(type, value, quoteStandardText),
  typeCheck,
  canAddConstraints: false,
  comments: "line",
  noteFor: ({ type, nativeTypes }) => (nativeTypes.sqlite ? null : noteForType(type)),
  inspect: (document) =>
    document.tables
      .filter((table) => /^sqlite_/i.test(table.name))
      .map((table) => ({ code: "sqliteTableNameReserved", tableId: table.id })),
};
