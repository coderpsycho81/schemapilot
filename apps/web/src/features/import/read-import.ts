import {
  createId,
  normalizeName,
  parseProject,
  uniqueName,
  type Dialect,
  type Project,
  type SchemaDocument,
} from "@schemapilot/schema-core";
import { guessDialect } from "@schemapilot/sql-import";

export const MAX_IMPORT_BYTES = 10_000_000;

export interface ImportSource {
  /** The name of the file, or null for pasted text. */
  fileName: string | null;
  text: string;
}

export type ImportContent =
  | { kind: "sql"; sql: string; dialect: Dialect | null }
  | { kind: "project"; project: Project }
  | { kind: "error"; error: "empty" | "notProject" };

/** Some tools on Windows save text as UTF-16, which starts with a byte order mark. */
export function decodeText(bytes: ArrayBuffer): string {
  const [first, second] = new Uint8Array(bytes, 0, Math.min(bytes.byteLength, 2));
  const encoding =
    first === 0xff && second === 0xfe ? "utf-16le" : first === 0xfe && second === 0xff ? "utf-16be" : "utf-8";
  return new TextDecoder(encoding).decode(bytes);
}

function parseJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

export function readImport({ text }: ImportSource): ImportContent {
  const content = text.trim();
  if (content === "") return { kind: "error", error: "empty" };
  if (!/^[[{]/.test(content)) return { kind: "sql", sql: text, dialect: guessDialect(text) };
  const project = parseProject(parseJson(content));
  return project ? { kind: "project", project } : { kind: "error", error: "notProject" };
}

/** Turns `shop.dump.sql` into `shop.dump`. */
export function projectNameOf(fileName: string): string {
  return fileName.replace(/\.[^.]*$/, "").trim() || fileName;
}

/** Copies tables under new ids, so that they can join a design that already contains them. */
export function withNewIds({ tables, layout }: SchemaDocument): SchemaDocument {
  const ids = new Map<string, string>();
  const renew = (id: string) => {
    const known = ids.get(id) ?? createId();
    ids.set(id, known);
    return known;
  };
  /** Columns only need to be unique within their table. */
  const renewColumn = (tableId: string, columnId: string) => renew(`${tableId}\0${columnId}`);

  return {
    tables: tables.map((table) => {
      const renewSets = (sets: typeof table.uniques) =>
        sets.map(({ columnIds }) => ({
          id: createId(),
          columnIds: columnIds.map((id) => renewColumn(table.id, id)),
        }));
      return {
        ...table,
        id: renew(table.id),
        columns: table.columns.map((column) => ({ ...column, id: renewColumn(table.id, column.id) })),
        primaryKey: table.primaryKey.map((id) => renewColumn(table.id, id)),
        uniques: renewSets(table.uniques),
        indexes: renewSets(table.indexes),
        checks: table.checks.map((check) => ({ ...check, id: createId() })),
        foreignKeys: table.foreignKeys.map((key) => ({
          ...key,
          id: createId(),
          targetTableId: renew(key.targetTableId),
          columns: key.columns.map((pair) => ({
            columnId: renewColumn(table.id, pair.columnId),
            targetColumnId: renewColumn(key.targetTableId, pair.targetColumnId),
          })),
        })),
      };
    }),
    layout: Object.fromEntries(Object.entries(layout).map(([id, position]) => [renew(id), position])),
  };
}

/** Renames tables whose names the design already uses. */
export function withFreeNames(addition: SchemaDocument, takenNames: readonly string[]): SchemaDocument {
  const taken = new Set(takenNames.map(normalizeName));
  const names = [...takenNames, ...addition.tables.map(({ name }) => name)];
  const tables = addition.tables.map((table) => {
    if (!taken.has(normalizeName(table.name))) return table;
    const name = uniqueName(table.name, names);
    names.push(name);
    return { ...table, name };
  });
  return { ...addition, tables };
}
