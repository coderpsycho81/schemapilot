import type { Column, ColumnType, Dialect, SchemaDocument, Table } from "@schemapilot/schema-core";

export type DialectIssueCode =
  | "sqliteTableNameReserved"
  | "postgresqlColumnNameReserved"
  | "mysqlTableNameUnsupported"
  | "mysqlColumnNameUnsupported"
  | "mysqlKeyNeedsLength"
  | "mysqlKeyTooLong"
  | "mysqlRowTooLarge"
  | "mysqlCheckOnForeignKey"
  | "mysqlDescriptionTooLong";

/** A valid design that one database cannot create. */
export interface DialectIssue {
  code: DialectIssueCode;
  tableId: string;
  columnId?: string;
}

export type SqlNoteCode =
  | "mysqlTimestampRange"
  | "mysqlLongVarchar"
  | "sqliteLengthNotEnforced"
  | "sqliteDecimalInexact"
  | "sqliteStoredAsText"
  | "sqliteForeignKeysOff";

/** A difference between the design and what the database will do, which does not stop generation. */
export interface SqlNote {
  code: SqlNoteCode;
  columns: { tableId: string; columnId: string }[];
}

export type ColumnNoteCode = Exclude<SqlNoteCode, "sqliteForeignKeysOff">;

type NowType = "date" | "time" | "timestamp" | "timestamptz";

/** Everything that differs between databases. The shape of the statements is shared. */
export interface DialectAdapter {
  name: Dialect;
  identifierQuote: '"' | "`";
  quoteText: (value: string) => string;
  /** `enumType` names a type created beforehand, for databases that have separate enum types. */
  typeName: (type: ColumnType, enumType: string) => string;
  hasEnumTypes: boolean;
  /** The definition of an automatically numbered key, without its name. */
  autoIncrementKey: (typeName: string) => string;
  now: Record<NowType, string>;
  randomUuid: string;
  literal: (type: ColumnType, value: string) => string;
  /** Rules that make up for a missing type, given the quoted column name. */
  typeCheck: (type: ColumnType, column: string) => string | null;
  /** Whether a constraint can be added to a table that already exists. */
  canAddConstraints: boolean;
  comments: "statement" | "inline" | "line";
  noteFor: (column: Column) => ColumnNoteCode | null;
  inspect: (document: SchemaDocument) => DialectIssue[];
}

export function quoteStandardText(value: string): string {
  return `'${value.replaceAll("'", "''")}'`;
}

/** Writes numbers and booleans as they are, and everything else as quoted text. */
export function standardLiteral(
  type: ColumnType,
  value: string,
  quoteText: (value: string) => string,
): string {
  switch (type.name) {
    case "smallint":
    case "integer":
    case "bigint":
    case "decimal":
    case "real":
    case "double":
      return value;
    case "boolean":
      return value.toUpperCase();
    case "binary":
      return `X'${value}'`;
    default:
      return quoteText(value);
  }
}

export function columnIssues(
  document: SchemaDocument,
  code: DialectIssueCode,
  matches: (column: Column, table: Table) => boolean,
): DialectIssue[] {
  return document.tables.flatMap((table) =>
    table.columns
      .filter((column) => matches(column, table))
      .map((column) => ({ code, tableId: table.id, columnId: column.id })),
  );
}
