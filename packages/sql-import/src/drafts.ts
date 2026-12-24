import {
  createId,
  normalizeName,
  type Column,
  type Dialect,
  type ReferentialAction,
  type Table,
} from "@schemapilot/schema-core";
import type { Token } from "./lexer";
import { shorten, type ImportReport, type ImportReportCode } from "./report";

export interface ForeignKeyDraft {
  table: Table;
  columnNames: string[];
  targetName: string;
  /** Empty when the SQL leaves out the columns, which means the primary key. */
  targetColumnNames: string[];
  onDelete: ReferentialAction;
  onUpdate: ReferentialAction;
  start: number;
}

/** Collects tables and reports while the statements are read. Foreign keys wait until all tables exist. */
export class Drafts {
  readonly tables: Table[] = [];
  readonly foreignKeys: ForeignKeyDraft[] = [];
  readonly reports: ImportReport[] = [];
  readonly enums = new Map<string, string[]>();
  readonly usedEnums = new Set<string>();
  private readonly lineStarts: number[];

  constructor(
    readonly sql: string,
    readonly dialect: Dialect,
  ) {
    this.lineStarts = [0, ...Array.from(sql.matchAll(/\n/g), ({ index }) => index + 1)];
  }

  lineAt(offset: number): number {
    let low = 0;
    let high = this.lineStarts.length;
    while (high - low > 1) {
      const middle = (low + high) >> 1;
      if ((this.lineStarts[middle] ?? 0) <= offset) low = middle;
      else high = middle;
    }
    return low + 1;
  }

  report(code: ImportReportCode, start: number, text: string, table?: Table): void {
    this.reports.push({
      code,
      line: this.lineAt(start),
      text: shorten(text),
      ...(table ? { table: table.name } : {}),
    });
  }

  reportTokens(code: ImportReportCode, tokens: readonly Token[], table?: Table): void {
    const first = tokens[0];
    const last = tokens.at(-1);
    if (first && last) this.report(code, first.start, this.sql.slice(first.start, last.end), table);
  }

  /** PostgreSQL turns names without quotes into lowercase. */
  nameOf(token: Token): string {
    const isFolded = this.dialect === "postgresql" && token.kind === "word";
    return isFolded ? token.value.replace(/[A-Z]/g, (letter) => letter.toLowerCase()) : token.value;
  }

  findTable(name: string): Table | undefined {
    return findByName(this.tables, name);
  }

  addTable(name: string): Table {
    const table: Table = {
      id: createId(),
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
    this.tables.push(table);
    return table;
  }

  /** Finds columns by name, or reports the first one that does not exist. */
  columnIds(table: Table, names: readonly string[], start: number): string[] | null {
    const ids: string[] = [];
    for (const name of names) {
      const column = findByName(table.columns, name);
      if (!column) {
        this.report("columnUnknown", start, name, table);
        return null;
      }
      ids.push(column.id);
    }
    return ids;
  }
}

export function findByName<T extends Pick<Column | Table, "name">>(
  items: readonly T[],
  name: string,
): T | undefined {
  return (
    items.find((item) => item.name === name) ??
    items.find((item) => normalizeName(item.name) === normalizeName(name))
  );
}
