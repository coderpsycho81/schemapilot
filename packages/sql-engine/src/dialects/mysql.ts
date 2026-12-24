import {
  findColumn,
  type Column,
  type ColumnType,
  type SchemaDocument,
  type Table,
} from "@schemapilot/schema-core";
import { resolveTypeSource } from "../type-source";
import { columnIssues, standardLiteral, type DialectAdapter, type DialectIssue } from "./dialect";

const BYTES_PER_CHARACTER = 4;
const MAX_KEY_BYTES = 3072;
const MAX_ROW_BYTES = 65_535;
/** Longer VARCHAR columns cannot fit in a row, so they become MEDIUMTEXT. */
const MAX_VARCHAR_LENGTH = 16_383;
/** An upper bound for numbers, dates and the row's pointer to a text or binary value. */
const SMALL_VALUE_BYTES = 32;
const VARCHAR_LENGTH_BYTES = 2;

const MAX_COLUMN_DESCRIPTION = 1024;
const MAX_TABLE_DESCRIPTION = 2048;

const UNSIZED_NATIVE_TYPE = /^(tiny|medium|long)?(text|blob)\b|^json\b|^geometry\b/i;

function quoteText(value: string): string {
  return `'${value.replaceAll("\\", "\\\\").replaceAll("'", "''")}'`;
}

function typeName(type: ColumnType): string {
  switch (type.name) {
    case "smallint":
    case "bigint":
    case "boolean":
    case "double":
    case "text":
    case "date":
    case "time":
    case "timestamp":
    case "json":
      return type.name === "timestamp" ? "DATETIME" : type.name.toUpperCase();
    case "integer":
      return "INT";
    case "real":
      return "FLOAT";
    case "timestamptz":
      return "TIMESTAMP";
    case "uuid":
      return "CHAR(36)";
    case "binary":
      return "BLOB";
    case "varchar":
      return type.length > MAX_VARCHAR_LENGTH ? "MEDIUMTEXT" : `VARCHAR(${type.length})`;
    case "char":
      return `CHAR(${type.length})`;
    case "decimal":
      return `DECIMAL(${type.precision}, ${type.scale})`;
    case "enum":
      return `ENUM(${type.values.map(quoteText).join(", ")})`;
  }
}

/** These types only accept a default written as an expression. */
function needsExpressionDefault(type: ColumnType): boolean {
  return type.name === "text" || type.name === "binary" || typeName(type) === "MEDIUMTEXT";
}

function literal(type: ColumnType, value: string): string {
  if (type.name === "json") return `(CAST(${quoteText(value)} AS JSON))`;
  const text = standardLiteral(type, value, quoteText);
  return needsExpressionDefault(type) ? `(${text})` : text;
}

/** The space a value takes in a key, or null when MySQL cannot index the type in full. */
function keyBytes(document: SchemaDocument, table: Table, column: Column): number | null {
  const source = resolveTypeSource(document, table, column).column;
  const native = source.nativeTypes.mysql;
  if (native) return UNSIZED_NATIVE_TYPE.test(native) ? null : SMALL_VALUE_BYTES;
  switch (source.type.name) {
    case "varchar":
    case "char":
      return source.type.length > MAX_VARCHAR_LENGTH ? null : source.type.length * BYTES_PER_CHARACTER;
    case "uuid":
      return 36 * BYTES_PER_CHARACTER;
    case "text":
    case "json":
    case "binary":
      return null;
    default:
      return SMALL_VALUE_BYTES;
  }
}

function keyIssues(document: SchemaDocument, table: Table): DialectIssue[] {
  const keys = [
    table.primaryKey,
    ...[...table.uniques, ...table.indexes].map((set) => set.columnIds),
    ...table.foreignKeys.map((key) => key.columns.map((pair) => pair.columnId)),
  ];
  const unsized = new Set<string>();
  let isTooLong = false;
  for (const columnIds of keys) {
    let total = 0;
    for (const columnId of columnIds) {
      const column = findColumn(table, columnId);
      const bytes = column ? keyBytes(document, table, column) : 0;
      if (bytes === null) unsized.add(columnId);
      total += bytes ?? 0;
    }
    isTooLong ||= total > MAX_KEY_BYTES;
  }
  return [
    ...[...unsized].map((columnId) => ({
      code: "mysqlKeyNeedsLength" as const,
      tableId: table.id,
      columnId,
    })),
    ...(isTooLong ? [{ code: "mysqlKeyTooLong" as const, tableId: table.id }] : []),
  ];
}

function rowBytes(table: Table): number {
  return table.columns.reduce((total, { type, nativeTypes }) => {
    const isSized = (type.name === "varchar" || type.name === "char") && !nativeTypes.mysql;
    if (!isSized || type.length > MAX_VARCHAR_LENGTH) return total + SMALL_VALUE_BYTES;
    return total + type.length * BYTES_PER_CHARACTER + VARCHAR_LENGTH_BYTES;
  }, 0);
}

function escapeRegExp(text: string): string {
  return text.replace(/[\\^$.*+?()[\]{}|]/g, "\\$&");
}

/** MySQL refuses a CHECK rule on a column that a foreign key may change by itself. */
function checksConflictWithForeignKey(table: Table): boolean {
  const names = table.foreignKeys
    .filter((key) => key.onDelete === "setNull" || key.onUpdate === "setNull" || key.onUpdate === "cascade")
    .flatMap((key) => key.columns.map((pair) => findColumn(table, pair.columnId)?.name ?? ""));
  return names.some((name) => {
    const mention = new RegExp(`(?<![\\p{L}\\p{N}_])${escapeRegExp(name)}(?![\\p{L}\\p{N}_])`, "iu");
    return table.checks.some((check) => mention.test(check.expression));
  });
}

function isUnsupportedName(name: string): boolean {
  return name.endsWith(" ") || /[\u{10000}-\u{10FFFF}]/u.test(name);
}

function inspect(document: SchemaDocument): DialectIssue[] {
  const tableIssues = document.tables.flatMap((table): DialectIssue[] => {
    const codes = [
      isUnsupportedName(table.name) && "mysqlTableNameUnsupported",
      rowBytes(table) > MAX_ROW_BYTES && "mysqlRowTooLarge",
      table.description.length > MAX_TABLE_DESCRIPTION && "mysqlDescriptionTooLong",
      checksConflictWithForeignKey(table) && "mysqlCheckOnForeignKey",
    ] as const;
    return [
      ...codes.filter((code) => code !== false).map((code) => ({ code, tableId: table.id })),
      ...keyIssues(document, table),
    ];
  });
  const nameIssues = columnIssues(document, "mysqlColumnNameUnsupported", ({ name }) =>
    isUnsupportedName(name),
  );
  const descriptionIssues = columnIssues(
    document,
    "mysqlDescriptionTooLong",
    ({ description }) => description.length > MAX_COLUMN_DESCRIPTION,
  );
  return [...tableIssues, ...nameIssues, ...descriptionIssues];
}

export const mysql: DialectAdapter = {
  name: "mysql",
  identifierQuote: "`",
  quoteText,
  typeName,
  hasEnumTypes: false,
  autoIncrementKey: (type) => `${type} AUTO_INCREMENT PRIMARY KEY`,
  now: {
    date: "(CURRENT_DATE)",
    time: "(CURRENT_TIME)",
    timestamp: "CURRENT_TIMESTAMP",
    timestamptz: "CURRENT_TIMESTAMP",
  },
  randomUuid: "(UUID())",
  literal,
  typeCheck: () => null,
  canAddConstraints: true,
  comments: "inline",
  noteFor: ({ type, nativeTypes }) => {
    if (nativeTypes.mysql) return null;
    if (type.name === "timestamptz") return "mysqlTimestampRange";
    return type.name === "varchar" && type.length > MAX_VARCHAR_LENGTH ? "mysqlLongVarchar" : null;
  },
  inspect,
};
