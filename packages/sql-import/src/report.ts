export type ImportReportCode =
  /** The statement could not be read, so nothing from it was used. */
  | "syntax"
  /** A statement that does not describe tables, such as INSERT. */
  | "statementSkipped"
  /** Part of a table definition that the schema model cannot hold. */
  | "detailSkipped"
  | "typeReplaced"
  | "foreignKeyTypeChanged"
  | "nameReplaced"
  | "tableUnknown"
  | "columnUnknown"
  | "tableRepeated";

/** Something in the SQL that did not make it into the design unchanged. */
export interface ImportReport {
  code: ImportReportCode;
  line: number;
  /** The SQL or the name that the report is about. */
  text: string;
  /** The table the detail belongs to, when there is one. */
  table?: string;
}

const MAX_TEXT_LENGTH = 120;

export function shorten(text: string): string {
  const line = text.replace(/\s+/g, " ").trim();
  return line.length > MAX_TEXT_LENGTH ? `${line.slice(0, MAX_TEXT_LENGTH - 1)}…` : line;
}

export class SqlSyntaxError extends Error {
  constructor(
    readonly offset: number,
    readonly near: string,
  ) {
    super(`Unexpected ${near}`);
  }
}
