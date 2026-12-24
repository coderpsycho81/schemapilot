import {
  canAutoIncrement,
  createId,
  findTable,
  allowedDefaultKinds,
  foreignKeyOf,
  isSameType,
  typeFamily,
  type Column,
  type Dialect,
  type ForeignKey,
  type SchemaDocument,
  type Table,
} from "@schemapilot/schema-core";
import { Drafts, findByName, type ForeignKeyDraft } from "./drafts";
import type { Token } from "./lexer";
import { SqlSyntaxError, type ImportReport } from "./report";
import { splitStatements } from "./statements";
import { TableReader } from "./table-reader";
import { TokenReader } from "./token-reader";

/** First words of statements that are valid but do not describe tables. */
const OTHER_STATEMENTS = new Set(
  `ANALYZE ATTACH BEGIN CALL CLUSTER COMMIT COPY DELETE DETACH DO DROP END EXPLAIN GRANT INSERT LOCK PRAGMA
   REINDEX RELEASE RENAME REPLACE RESET REVOKE ROLLBACK SAVEPOINT SELECT SET SHOW START TRUNCATE UNLOCK
   UPDATE USE VACUUM VALUES WITH`.split(/\s+/),
);
/** What CREATE, ALTER and COMMENT ON can name besides tables, columns, indexes and enum types. */
const OTHER_OBJECTS = new Set(
  `AGGREGATE ALGORITHM CAST COLLATION CONSTRAINT CONVERSION DATABASE DEFAULT DEFINER DOMAIN EVENT EXTENSION
   FOREIGN FULLTEXT FUNCTION INDEX LANGUAGE MATERIALIZED OPERATOR OR POLICY PROCEDURE PUBLICATION ROLE RULE
   SCHEMA SEQUENCE SERVER SPATIAL SQL STATISTICS SUBSCRIPTION TABLESPACE TEXT TRIGGER TYPE USER VIEW
   VIRTUAL`.split(/\s+/),
);
const TABLE_MODIFIERS = new Set(["TEMP", "TEMPORARY", "UNLOGGED", "GLOBAL", "LOCAL"]);
/** Schemas that tables belong to when none is given. */
const DEFAULT_SCHEMAS = new Set(["public", "main"]);
const LABEL_WORDS = 2;

export interface ImportedSql {
  document: SchemaDocument;
  reports: ImportReport[];
}

class StatementReader {
  constructor(private readonly drafts: Drafts) {}

  read(reader: TokenReader): void {
    if (reader.accept("CREATE")) this.readCreate(reader);
    else if (reader.accept("ALTER TABLE")) this.readAlterTable(reader);
    else if (reader.accept("COMMENT ON")) this.readComment(reader);
    else if (reader.isPhrase("PRAGMA foreign_keys".toUpperCase()) && this.drafts.dialect === "sqlite") return;
    else if (reader.isAnyWord(OTHER_STATEMENTS) || reader.accept("ALTER")) this.skip(reader);
    else throw reader.unexpected();
  }

  private skip(reader: TokenReader): void {
    const words = reader.tokens.slice(0, LABEL_WORDS).filter(({ kind }) => kind === "word");
    const label = words.map(({ value }) => value.toUpperCase()).join(" ");
    this.drafts.report("statementSkipped", reader.tokens[0]?.start ?? 0, label);
  }

  private readCreate(reader: TokenReader): void {
    const start = reader.offset;
    while (reader.isAnyWord(TABLE_MODIFIERS)) reader.next();
    const modifiers = reader.tokens.slice(start, reader.offset);

    if (reader.accept("TABLE")) this.readCreateTable(reader, modifiers);
    else if (reader.accept("UNIQUE INDEX")) this.readCreateIndex(reader, "uniques");
    else if (reader.accept("INDEX")) this.readCreateIndex(reader, "indexes");
    else if (reader.accept("TYPE")) this.readCreateType(reader);
    else if (reader.isAnyWord(OTHER_OBJECTS)) this.skip(reader);
    else throw reader.unexpected();
  }

  /** Reads a table name that may start with a schema, which the design does not keep. */
  private readName(reader: TokenReader): { name: string; token: Token } {
    let token = reader.next();
    if (token.kind !== "word" && token.kind !== "name") throw reader.unexpected();
    if (reader.acceptSymbol(".")) {
      if (!DEFAULT_SCHEMAS.has(this.drafts.nameOf(token))) {
        this.drafts.report("detailSkipped", token.start, `${token.value}.`);
      }
      token = reader.next();
    }
    return { name: this.drafts.nameOf(token), token };
  }

  private readCreateTable(reader: TokenReader, modifiers: readonly Token[]): void {
    reader.accept("IF NOT EXISTS");
    const { name, token } = this.readName(reader);
    if (["AS", "LIKE", "OF", "PARTITION"].some((word) => reader.isWord(word))) {
      this.drafts.reportTokens("detailSkipped", reader.tokens);
      return;
    }
    if (this.drafts.findTable(name)) {
      this.drafts.report("tableRepeated", token.start, name);
      return;
    }
    const table = this.drafts.addTable(name);
    if (this.drafts.dialect === "sqlite") table.description = reader.tokens[0]?.comment ?? "";
    const tableReader = new TableReader(this.drafts, table);
    this.drafts.reportTokens("detailSkipped", modifiers, table);
    try {
      const body = reader.group();
      if (!body.isDone) tableReader.readBody(body);
      tableReader.readOptions(reader);
    } catch (error) {
      this.drafts.tables.pop();
      this.drafts.foreignKeys.splice(
        0,
        Infinity,
        ...this.drafts.foreignKeys.filter((key) => key.table !== table),
      );
      throw error;
    }
  }

  private knownTable(reader: TokenReader): Table | null {
    const { name, token } = this.readName(reader);
    const table = this.drafts.findTable(name);
    if (!table) this.drafts.report("tableUnknown", token.start, name);
    return table ?? null;
  }

  private readCreateIndex(reader: TokenReader, kind: "uniques" | "indexes"): void {
    reader.accept("CONCURRENTLY");
    reader.accept("IF NOT EXISTS");
    const nameToken = reader.isWord("ON") ? null : this.readName(reader).token;
    if (this.drafts.dialect === "mysql" && reader.accept("USING")) reader.next();
    reader.expect("ON");
    reader.accept("ONLY");
    const table = this.knownTable(reader);
    if (!table) return;
    const method = reader.accept("USING") ? reader.next().value.toLowerCase() : "btree";
    const tableReader = new TableReader(this.drafts, table);
    const reportCount = this.drafts.reports.length;
    const names = tableReader.readColumns(reader);
    if (
      method !== "btree" ||
      !names ||
      reader.tokens.some((token) => token.kind === "word" && /^where$/i.test(token.value))
    ) {
      this.drafts.reports.length = reportCount;
      this.drafts.reportTokens("detailSkipped", reader.tokens, table);
      return;
    }
    tableReader.addSet(kind, names, reader.tokens[0]?.start ?? 0);
    tableReader.checkName(nameToken, kind === "uniques" ? "key" : "idx");
    this.drafts.reportTokens("detailSkipped", reader.rest(), table);
  }

  private readCreateType(reader: TokenReader): void {
    const { name } = this.readName(reader);
    if (!reader.accept("AS ENUM")) {
      this.skip(reader);
      return;
    }
    const values = reader.group().tokens.filter(({ kind }) => kind === "text");
    this.drafts.enums.set(
      name,
      values.map(({ value }) => value),
    );
    if (!reader.isDone) throw reader.unexpected();
  }

  private readAlterTable(reader: TokenReader): void {
    reader.accept("IF EXISTS");
    reader.accept("ONLY");
    const table = this.knownTable(reader);
    if (!table) return;
    do this.readAlterAction(reader, table);
    while (reader.acceptSymbol(","));
    if (!reader.isDone) throw reader.unexpected();
  }

  private readAlterAction(reader: TokenReader, table: Table): void {
    const tableReader = new TableReader(this.drafts, table);
    const start = reader.offset;
    if (reader.accept("ADD")) {
      if (tableReader.isConstraint(reader)) tableReader.readConstraint(reader);
      else {
        reader.accept("COLUMN");
        reader.accept("IF NOT EXISTS");
        tableReader.readColumn(reader);
      }
    } else if (this.drafts.dialect === "mysql" && reader.accept("MODIFY")) {
      reader.accept("COLUMN");
      tableReader.modifyColumn(reader);
    } else if (reader.accept("ALTER") && this.readAlterColumn(reader, tableReader, table)) {
      return;
    } else {
      reader.until();
      this.drafts.reportTokens("detailSkipped", reader.tokens.slice(start, reader.offset), table);
    }
  }

  private readAlterColumn(reader: TokenReader, tableReader: TableReader, table: Table): boolean {
    reader.accept("COLUMN");
    const column = findByName(table.columns, this.drafts.nameOf(reader.next()));
    if (!column) return false;
    if (reader.accept("SET DEFAULT")) tableReader.readDefaultOf(reader, column);
    else if (reader.accept("SET NOT NULL")) column.nullable = false;
    else if (reader.accept("DROP NOT NULL")) column.nullable = true;
    else if (reader.accept("DROP DEFAULT")) column.default = null;
    else if (reader.accept("ADD")) tableReader.readIdentity(reader, column);
    else return false;
    return true;
  }

  private readComment(reader: TokenReader): void {
    const isColumn = reader.accept("COLUMN");
    if (!isColumn && !reader.accept("TABLE")) {
      if (!reader.isAnyWord(OTHER_OBJECTS)) throw reader.unexpected();
      this.skip(reader);
      return;
    }
    const names: Token[] = [];
    do names.push(reader.next());
    while (reader.acceptSymbol("."));
    reader.expect("IS");
    const text = reader.next();
    const columnToken = isColumn ? names.pop() : undefined;
    const tableToken = names.at(-1);
    if (!tableToken) throw reader.unexpected();
    const table = this.drafts.findTable(this.drafts.nameOf(tableToken));
    const column = table && columnToken && findByName(table.columns, this.drafts.nameOf(columnToken));
    const target = isColumn ? column : table;
    if (target) target.description = text.kind === "text" ? text.value : "";
    else if (table && columnToken)
      this.drafts.report("columnUnknown", columnToken.start, columnToken.value, table);
    else this.drafts.report("tableUnknown", tableToken.start, tableToken.value);
  }
}

function resolveForeignKey(drafts: Drafts, draft: ForeignKeyDraft): ForeignKey | null {
  const target = drafts.findTable(draft.targetName);
  if (!target) {
    drafts.report("tableUnknown", draft.start, draft.targetName, draft.table);
    return null;
  }
  const columnIds = drafts.columnIds(draft.table, draft.columnNames, draft.start);
  const targetIds =
    draft.targetColumnNames.length > 0
      ? drafts.columnIds(target, draft.targetColumnNames, draft.start)
      : target.primaryKey;
  if (!columnIds || !targetIds) return null;
  if (targetIds.length === 0 || targetIds.length !== columnIds.length) {
    drafts.report(
      "columnUnknown",
      draft.start,
      `${draft.targetName} (${draft.targetColumnNames.join(", ")})`,
      draft.table,
    );
    return null;
  }
  const columns = columnIds.map((columnId, index) => ({ columnId, targetColumnId: targetIds[index] ?? "" }));
  return {
    id: createId(),
    targetTableId: target.id,
    columns,
    onDelete: draft.onDelete,
    onUpdate: draft.onUpdate,
  };
}

/** Gives foreign key columns the type of the column they refer to, following chains of keys. */
function alignForeignKeyTypes(drafts: Drafts): void {
  const document = { tables: drafts.tables, layout: {} };
  const declared = new Map<Column, Column["type"]>();
  for (let pass = 0; pass < drafts.tables.length; pass += 1) {
    let hasChanged = false;
    for (const table of drafts.tables) {
      for (const column of table.columns) {
        const key = foreignKeyOf(table, column.id);
        const pair = key?.columns.find(({ columnId }) => columnId === column.id);
        const target = key && findTable(document, key.targetTableId);
        const source = target?.columns.find(({ id }) => id === pair?.targetColumnId);
        if (!source || source === column || isSameType(source.type, column.type)) continue;
        if (!declared.has(column)) declared.set(column, column.type);
        column.type = source.type;
        column.nativeTypes = {};
        hasChanged = true;
      }
    }
    if (!hasChanged) break;
  }
  for (const table of drafts.tables) {
    for (const column of table.columns) {
      const before = declared.get(column);
      const isLoss =
        before && !isSameType(before, column.type) && typeFamily(before) !== typeFamily(column.type);
      if (isLoss && drafts.dialect !== "sqlite")
        drafts.report("foreignKeyTypeChanged", 0, column.name, table);
    }
  }
}

function finishTable(drafts: Drafts, table: Table): void {
  for (const column of table.columns) {
    if (table.primaryKey.includes(column.id)) column.nullable = false;
    if (column.autoIncrement && !canAutoIncrement(table, column)) {
      column.autoIncrement = false;
      drafts.report("detailSkipped", 0, `${column.name}: AUTO_INCREMENT`, table);
    }
    if (column.autoIncrement) column.default = null;
    if (column.default && !allowedDefaultKinds(column).includes(column.default.kind)) column.default = null;
  }
  const keyColumns = new Set(table.foreignKeys.flatMap((key) => key.columns.map((pair) => pair.columnId)));
  table.isJunction =
    table.foreignKeys.length === 2 &&
    keyColumns.size === table.columns.length &&
    table.primaryKey.length === keyColumns.size;
}

/**
 * Reads CREATE TABLE and related statements into a schema. Nothing is ever executed.
 * Whatever the schema cannot hold is listed in the reports instead of being dropped silently.
 */
export function parseSql(sql: string, dialect: Dialect): ImportedSql {
  const drafts = new Drafts(sql, dialect);
  const statementReader = new StatementReader(drafts);
  const report = (error: SqlSyntaxError) => drafts.report("syntax", error.offset, error.near);

  for (const { tokens, error } of splitStatements(sql, dialect)) {
    if (error) {
      report(error);
    } else if (tokens[0]?.kind === "end") {
      drafts.report("statementSkipped", tokens[0].start, tokens[0].value.split(/\s/)[0] ?? "");
    } else {
      try {
        statementReader.read(new TokenReader(sql, tokens));
      } catch (caught) {
        if (!(caught instanceof SqlSyntaxError)) throw caught;
        report(caught);
      }
    }
  }

  for (const draft of drafts.foreignKeys) {
    const key = resolveForeignKey(drafts, draft);
    if (key) draft.table.foreignKeys.push(key);
  }
  alignForeignKeyTypes(drafts);
  for (const name of drafts.enums.keys()) {
    if (!drafts.usedEnums.has(name)) drafts.report("detailSkipped", sql.indexOf(name), `CREATE TYPE ${name}`);
  }
  for (const table of drafts.tables) finishTable(drafts, table);

  return {
    document: {
      tables: drafts.tables,
      layout: Object.fromEntries(drafts.tables.map((table) => [table.id, { x: 0, y: 0 }])),
    },
    reports: drafts.reports.sort((a, b) => a.line - b.line),
  };
}
