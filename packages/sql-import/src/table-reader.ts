import {
  createColumnType,
  createId,
  isContainedExpression,
  type Column,
  type ColumnDefault,
  type ReferentialAction,
  type Table,
} from "@schemapilot/schema-core";
import { readType } from "./column-types";
import { readDefault } from "./defaults";
import { findByName, type Drafts } from "./drafts";
import { expressionText, withoutOuterParentheses } from "./expressions";
import type { Token } from "./lexer";
import type { TokenReader } from "./token-reader";

const CONSTRAINT_WORDS = new Set(["CONSTRAINT", "PRIMARY", "FOREIGN", "UNIQUE", "CHECK", "EXCLUDE"]);
const MYSQL_KEY_WORDS = new Set(["KEY", "INDEX", "FULLTEXT", "SPATIAL"]);
/** Words that end a default value or a detail that the schema model cannot hold. */
const COLUMN_RULE_WORDS = new Set([
  "CONSTRAINT",
  "NOT",
  "NULL",
  "DEFAULT",
  "PRIMARY",
  "UNIQUE",
  "KEY",
  "CHECK",
  "REFERENCES",
  "GENERATED",
  "AS",
  "COLLATE",
  "COMMENT",
  "ON",
  "AUTO_INCREMENT",
  "AUTOINCREMENT",
  "CHARACTER",
  "CHARSET",
  "INVISIBLE",
  "VISIBLE",
  "STORAGE",
  "COMPRESSION",
  "COLUMN_FORMAT",
  "SRID",
  "VIRTUAL",
  "STORED",
  "MATCH",
  "DEFERRABLE",
  "INITIALLY",
  "ENFORCED",
  "FIRST",
  "AFTER",
]);
/** Rules with one value that the schema model has no place for. */
const UNSUPPORTED_WITH_VALUE = new Set([
  "COLLATE",
  "CHARSET",
  "STORAGE",
  "COMPRESSION",
  "COLUMN_FORMAT",
  "SRID",
  "AFTER",
]);
const UNSUPPORTED_ALONE = new Set(["INVISIBLE", "FIRST", "ENFORCED"]);
const TABLE_OPTION_WORDS = {
  postgresql: new Set(["INHERITS", "PARTITION", "WITH", "WITHOUT", "USING", "TABLESPACE", "ON"]),
  sqlite: new Set(["WITHOUT", "STRICT"]),
  mysql: new Set([
    "DEFAULT",
    "ENGINE",
    "CHARSET",
    "CHARACTER",
    "COLLATE",
    "COMMENT",
    "AUTO_INCREMENT",
    "ROW_FORMAT",
    "KEY_BLOCK_SIZE",
    "AVG_ROW_LENGTH",
    "CHECKSUM",
    "COMPRESSION",
    "CONNECTION",
    "DATA",
    "INDEX",
    "DELAY_KEY_WRITE",
    "ENCRYPTION",
    "INSERT_METHOD",
    "MAX_ROWS",
    "MIN_ROWS",
    "PACK_KEYS",
    "PASSWORD",
    "STATS_AUTO_RECALC",
    "STATS_PERSISTENT",
    "STATS_SAMPLE_PAGES",
    "TABLESPACE",
    "UNION",
    "PARTITION",
  ]),
} as const;
const DEFAULT_MYSQL_ENGINE = /^ENGINE ?=? ?InnoDB$/i;

/** CHARACTER also starts the type `character varying`. */
function startsRule(reader: TokenReader): boolean {
  return (
    reader.isAnyWord(COLUMN_RULE_WORDS) && (!reader.isWord("CHARACTER") || reader.isPhrase("CHARACTER SET"))
  );
}

/** Reads the parts of CREATE TABLE and ALTER TABLE that define one table. */
export class TableReader {
  constructor(
    private readonly drafts: Drafts,
    private readonly table: Table,
  ) {}

  readBody(body: TokenReader): void {
    do {
      if (this.isConstraint(body)) this.readConstraint(body);
      else this.readColumn(body);
      if (!body.isDone && !body.isSymbol(",")) throw body.unexpected();
    } while (body.acceptSymbol(","));
  }

  readOptions(reader: TokenReader): void {
    const { dialect } = this.drafts;
    while (!reader.isDone) {
      if (!reader.isAnyWord(TABLE_OPTION_WORDS[dialect])) throw reader.unexpected();
      if (dialect === "mysql") {
        this.readMysqlOption(reader);
        reader.acceptSymbol(",");
      } else if (dialect === "sqlite") {
        const start = reader.offset;
        if (!reader.accept("WITHOUT ROWID")) reader.expect("STRICT");
        this.reportSince(reader, start);
        reader.acceptSymbol(",");
      } else {
        this.drafts.reportTokens("detailSkipped", reader.rest(), this.table);
      }
    }
  }

  isConstraint(reader: TokenReader): boolean {
    if (reader.isAnyWord(CONSTRAINT_WORDS)) return true;
    if (this.drafts.dialect === "mysql") return reader.isAnyWord(MYSQL_KEY_WORDS);
    return this.drafts.dialect === "postgresql" && reader.isWord("LIKE");
  }

  readColumn(reader: TokenReader): void {
    const token = reader.next();
    if (token.kind !== "word" && token.kind !== "name") throw reader.unexpected();
    const column: Column = {
      id: createId(),
      name: this.drafts.nameOf(token),
      type: createColumnType("text"),
      nativeTypes: {},
      nullable: true,
      autoIncrement: false,
      default: null,
      description: this.drafts.dialect === "sqlite" ? token.comment : "",
    };
    this.table.columns.push(column);
    this.readDefinition(reader, column);
  }

  /** Replaces a column's definition but keeps its keys, as MODIFY COLUMN does. */
  modifyColumn(reader: TokenReader): void {
    const token = reader.next();
    const column = findByName(this.table.columns, this.drafts.nameOf(token));
    if (!column) {
      this.drafts.report("columnUnknown", token.start, token.value, this.table);
      reader.until();
      return;
    }
    Object.assign(column, { nullable: true, autoIncrement: false, default: null, nativeTypes: {} });
    this.readDefinition(reader, column);
  }

  readDefaultOf(reader: TokenReader, column: Column): void {
    const start = reader.offset;
    let isFirst = true;
    const tokens = reader.until((current) => {
      const isRule = !isFirst && startsRule(current);
      isFirst = false;
      return isRule;
    });
    if (tokens.length === 0) throw reader.unexpected();
    const result = readDefault(reader.sql, tokens, column.type, this.drafts.dialect);
    if (result.kind === "sequence") column.autoIncrement = true;
    else if (result.kind === "none") column.default = null;
    else if (result.kind === "unsupported") this.reportSince(reader, start, "DEFAULT ");
    else {
      column.default = result.value;
      column.type = result.type;
    }
  }

  readIdentity(reader: TokenReader, column: Column): void {
    const start = reader.offset;
    reader.expect("GENERATED");
    const isAlways = reader.accept("ALWAYS");
    if (!isAlways) reader.expect("BY DEFAULT");
    reader.expect("AS");
    if (!reader.accept("IDENTITY")) {
      reader.group();
      if (!reader.accept("STORED")) reader.accept("VIRTUAL");
      this.reportSince(reader, start);
      return;
    }
    column.autoIncrement = true;
    if (isAlways) this.reportSince(reader, start);
    if (reader.isSymbol("(")) reader.group();
  }

  readConstraint(reader: TokenReader): void {
    const start = reader.offset;
    const name = reader.accept("CONSTRAINT") && !reader.isAnyWord(CONSTRAINT_WORDS) ? reader.next() : null;
    const offset = reader.peek()?.start ?? 0;

    if (reader.accept("PRIMARY KEY")) {
      this.readIndexMethod(reader);
      this.setPrimaryKey(this.readColumns(reader), offset);
      this.checkName(name, "pkey");
      this.skipRest(reader);
    } else if (reader.accept("UNIQUE")) {
      const indexName = this.readMysqlKeyName(reader);
      this.readIndexMethod(reader);
      if (reader.accept("NULLS NOT DISTINCT")) this.reportSince(reader, reader.offset - 3);
      if (reader.accept("USING INDEX")) return this.reportSkipped(reader, start);
      this.addSet("uniques", this.readColumns(reader), offset);
      this.checkName(name ?? indexName, "key");
      this.skipRest(reader);
    } else if (reader.accept("CHECK")) {
      this.addCheck(reader);
      this.checkName(name, "check");
      this.skipRest(reader);
    } else if (reader.accept("FOREIGN KEY")) {
      this.readMysqlKeyName(reader);
      const columnNames = this.readColumns(reader);
      reader.expect("REFERENCES");
      if (columnNames) this.readReference(reader, columnNames);
      this.checkName(name, "fkey");
      this.skipRest(reader);
    } else if (this.drafts.dialect === "mysql" && (reader.accept("KEY") || reader.accept("INDEX"))) {
      const indexName = this.readMysqlKeyName(reader);
      this.readIndexMethod(reader);
      this.addSet("indexes", this.readColumns(reader), offset);
      this.checkName(indexName, "idx");
      this.skipRest(reader);
    } else if (this.isConstraint(reader) && !reader.isWord("PRIMARY") && !reader.isWord("FOREIGN")) {
      this.reportSkipped(reader, start);
    } else {
      throw reader.unexpected();
    }
  }

  /** Reads an index or key's columns. Returns null when an entry is an expression. */
  readColumns(reader: TokenReader): string[] | null {
    const start = reader.offset;
    const group = reader.group();
    const names: string[] = [];
    let isExpression = false;
    do {
      const token = group.next();
      if (
        (token.kind !== "word" && token.kind !== "name") ||
        (group.isSymbol("(") && group.peek(1)?.kind !== "number")
      ) {
        isExpression = true;
      } else {
        names.push(this.drafts.nameOf(token));
        group.accept("ASC");
      }
      const details = group.until();
      if (details.length > 0 && !isExpression)
        this.drafts.reportTokens("detailSkipped", [token, ...details], this.table);
    } while (group.acceptSymbol(","));
    if (isExpression) this.reportSince(reader, start);
    return isExpression ? null : names;
  }

  addSet(kind: "uniques" | "indexes", names: string[] | null, start: number): void {
    const columnIds = names && this.drafts.columnIds(this.table, names, start);
    if (columnIds) this.table[kind].push({ id: createId(), columnIds });
  }

  /** The schema model names constraints by itself, so other names are reported as replaced. */
  checkName(name: Token | null, suffix: "pkey" | "key" | "fkey" | "idx" | "check"): void {
    if (!name) return;
    const isUsual =
      name.value.startsWith(this.table.name.slice(0, 40)) &&
      new RegExp(`_${suffix}(_?\\d+)?$`).test(name.value);
    if (!isUsual) this.drafts.report("nameReplaced", name.start, name.value, this.table);
  }

  private reportSince(reader: TokenReader, start: number, prefix = ""): void {
    const tokens = reader.tokens.slice(start, reader.offset);
    this.drafts.report("detailSkipped", tokens[0]?.start ?? 0, prefix + reader.text(tokens), this.table);
  }

  private reportSkipped(reader: TokenReader, start: number): void {
    reader.until();
    this.reportSince(reader, start);
  }

  private skipRest(reader: TokenReader): void {
    this.drafts.reportTokens("detailSkipped", reader.until(), this.table);
  }

  private readIndexMethod(reader: TokenReader): void {
    if (this.drafts.dialect === "mysql" && reader.accept("USING")) reader.next();
  }

  private readMysqlKeyName(reader: TokenReader): Token | null {
    if (this.drafts.dialect !== "mysql") return null;
    if (!reader.accept("KEY")) reader.accept("INDEX");
    return reader.isSymbol("(") || reader.isWord("USING") ? null : reader.next();
  }

  private setPrimaryKey(names: string[] | null, start: number): void {
    const columnIds = names && this.drafts.columnIds(this.table, names, start);
    if (columnIds) this.table.primaryKey = columnIds;
  }

  private addCheck(reader: TokenReader, column?: Column): void {
    const start = reader.offset;
    const tokens = withoutOuterParentheses(reader.group().tokens);
    if (column && this.drafts.dialect === "sqlite" && this.applyValueList(tokens, column)) return;
    const expression = expressionText(reader.sql, tokens, this.drafts.dialect);
    if (isContainedExpression(expression)) this.table.checks.push({ id: createId(), expression });
    else this.reportSince(reader, start, "CHECK ");
  }

  /** SQLite has no boolean or enum type, so `CHECK (status IN ('new', 'paid'))` stands for one. */
  private applyValueList(tokens: readonly Token[], column: Column): boolean {
    const [name, word, open, ...rest] = tokens;
    const isList =
      name?.value === column.name &&
      /^in$/i.test(word?.value ?? "") &&
      open?.value === "(" &&
      rest.at(-1)?.value === ")";
    const values = rest.slice(0, -1).filter((_, index) => index % 2 === 0);
    const separators = rest.slice(0, -1).filter((_, index) => index % 2 === 1);
    if (
      !isList ||
      values.length === 0 ||
      separators.some((token) => token.kind !== "symbol" || token.value !== ",")
    )
      return false;

    if (column.type.name === "integer" && values.map(({ value }) => value).join() === "0,1") {
      column.type = { name: "boolean" };
    } else if (column.type.name === "text" && values.every(({ kind }) => kind === "text")) {
      column.type = { name: "enum", values: values.map(({ value }) => value) };
    } else {
      return false;
    }
    column.nativeTypes = {};
    column.default = this.defaultForList(column.default, column);
    return true;
  }

  private defaultForList(value: ColumnDefault | null, column: Column): ColumnDefault | null {
    if (column.type.name !== "boolean" || !value) return value;
    const text = value.kind === "literal" ? value.value : value.kind === "expression" ? value.sql : "";
    if (/^(1|true)$/i.test(text)) return { kind: "literal", value: "true" };
    return /^(0|false)$/i.test(text) ? { kind: "literal", value: "false" } : value;
  }

  private readDefinition(reader: TokenReader, column: Column): void {
    const { dialect, enums } = this.drafts;
    if (!reader.isDone && !reader.isSymbol(",") && !startsRule(reader)) {
      const start = reader.offset;
      const imported = readType(reader, dialect, enums);
      column.type = imported.type;
      column.nativeTypes = imported.nativeTypes;
      if (dialect === "postgresql" && imported.type.name === "enum") {
        const typeName = reader.tokens[reader.offset - 1];
        if (!typeName) throw reader.unexpected();
        this.drafts.usedEnums.add(this.drafts.nameOf(typeName));
        if (this.drafts.nameOf(typeName) !== `${this.table.name}_${column.name}`) {
          this.drafts.report("nameReplaced", typeName.start, typeName.value, this.table);
        }
      }
      if (imported.isSerial) Object.assign(column, { autoIncrement: true, nullable: false });
      if (!imported.isExact) {
        this.drafts.reportTokens("typeReplaced", reader.tokens.slice(start, reader.offset), this.table);
      }
    } else if (dialect !== "sqlite") {
      throw reader.unexpected();
    }
    while (!reader.isDone && !reader.isSymbol(",")) this.readColumnRule(reader, column);
  }

  private readColumnRule(reader: TokenReader, column: Column): void {
    const start = reader.offset;
    const name = reader.accept("CONSTRAINT") ? reader.next() : null;
    const offset = reader.peek()?.start ?? 0;

    if (reader.accept("NOT NULL")) column.nullable = false;
    else if (reader.accept("NULL")) column.nullable = true;
    else if (reader.accept("DEFAULT")) this.readDefaultOf(reader, column);
    else if (reader.accept("PRIMARY KEY") || (this.drafts.dialect === "mysql" && reader.accept("KEY"))) {
      this.readInlineKey(reader, column);
      this.checkName(name, "pkey");
    } else if (reader.accept("UNIQUE")) {
      if (this.drafts.dialect === "mysql") reader.accept("KEY");
      this.addSet("uniques", [column.name], offset);
      this.checkName(name, "key");
    } else if (reader.accept("CHECK")) {
      this.addCheck(reader, column);
      this.checkName(name, "check");
    } else if (reader.accept("REFERENCES")) {
      this.readReference(reader, [column.name]);
      this.checkName(name, "fkey");
    } else if (reader.isWord("GENERATED")) this.readIdentity(reader, column);
    else if (reader.accept("AS")) {
      reader.group();
      if (!reader.accept("STORED")) reader.accept("VIRTUAL");
      this.reportSince(reader, start);
    } else if (reader.accept("AUTO_INCREMENT")) column.autoIncrement = true;
    else if (reader.accept("COMMENT")) column.description = reader.next().value;
    else if (reader.accept("VISIBLE")) return;
    else this.readUnsupportedRule(reader, start);
  }

  private readInlineKey(reader: TokenReader, column: Column): void {
    this.table.primaryKey = [column.id];
    const isDescending = !reader.accept("ASC") && reader.accept("DESC");
    if (isDescending) this.reportSince(reader, reader.offset - 1);
    const isRowNumber = this.drafts.dialect === "sqlite" && column.type.name === "integer" && !isDescending;
    if (reader.accept("AUTOINCREMENT") || (isRowNumber && column.nullable && !column.default)) {
      column.autoIncrement = true;
    }
  }

  private readUnsupportedRule(reader: TokenReader, start: number): void {
    if (reader.accept("ON UPDATE")) {
      reader.next();
      if (reader.isSymbol("(")) reader.group();
    } else if (reader.accept("ON CONFLICT") || reader.accept("CHARACTER SET") || reader.accept("INITIALLY")) {
      reader.next();
    } else if (
      reader.accept("NOT ENFORCED") ||
      reader.accept("NOT DEFERRABLE") ||
      reader.accept("DEFERRABLE")
    ) {
      reader.accept("INITIALLY DEFERRED");
    } else if (reader.isAnyWord(UNSUPPORTED_WITH_VALUE)) {
      reader.next();
      reader.next();
      if (reader.acceptSymbol(".")) reader.next();
    } else if (reader.isAnyWord(UNSUPPORTED_ALONE)) {
      reader.next();
    } else {
      throw reader.unexpected();
    }
    this.reportSince(reader, start);
  }

  private readReference(reader: TokenReader, columnNames: string[]): void {
    const token = this.readTableName(reader);
    const targetColumnNames = reader.isSymbol("(") ? (this.readColumns(reader) ?? []) : [];
    const actions: Record<"DELETE" | "UPDATE", ReferentialAction> = {
      DELETE: "noAction",
      UPDATE: "noAction",
    };
    for (;;) {
      const start = reader.offset;
      const event = (["DELETE", "UPDATE"] as const).find((word) => reader.accept(`ON ${word}`));
      if (event) {
        if (reader.accept("CASCADE")) actions[event] = "cascade";
        else if (reader.accept("RESTRICT")) actions[event] = "restrict";
        else if (reader.accept("SET NULL")) actions[event] = "setNull";
        else if (reader.accept("SET DEFAULT")) this.reportSince(reader, start);
        else reader.expect("NO ACTION");
      } else if (reader.accept("MATCH")) {
        if (!reader.accept("SIMPLE")) {
          reader.next();
          this.reportSince(reader, start);
        }
      } else {
        break;
      }
    }
    this.drafts.foreignKeys.push({
      table: this.table,
      columnNames,
      targetName: this.drafts.nameOf(token),
      targetColumnNames,
      onDelete: actions.DELETE,
      onUpdate: actions.UPDATE,
      start: token.start,
    });
  }

  private readTableName(reader: TokenReader): Token {
    const token = reader.next();
    if (token.kind !== "word" && token.kind !== "name") throw reader.unexpected();
    return reader.acceptSymbol(".") ? reader.next() : token;
  }

  private readMysqlOption(reader: TokenReader): void {
    const start = reader.offset;
    if (reader.isWord("PARTITION")) {
      this.drafts.reportTokens("detailSkipped", reader.rest(), this.table);
      return;
    }
    reader.accept("DEFAULT");
    if (reader.accept("COMMENT")) {
      reader.acceptSymbol("=");
      this.table.description = reader.next().value;
      return;
    }
    const word = reader.next().value.toUpperCase();
    if (["CHARACTER", "DATA", "INDEX"].includes(word)) reader.next();
    reader.acceptSymbol("=");
    if (reader.isSymbol("(")) reader.group();
    else reader.next();
    if (!DEFAULT_MYSQL_ENGINE.test(reader.textFrom(start))) this.reportSince(reader, start);
  }
}
