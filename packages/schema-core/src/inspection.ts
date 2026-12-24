import {
  addColumn,
  createId,
  referenceColumn,
  removeColumnSet,
  saveColumnSet,
  setPrimaryKey,
  updateColumn,
  dependsOn,
} from "./commands";
import { createColumnType, typeFamily, type ColumnType } from "./data-types";
import type { Column, SchemaDocument, Table } from "./model";
import { normalizeName, singularize } from "./names";
import { findTable, foreignKeyOf } from "./queries";

export type DesignFindingCode =
  | "primaryKeyMissing"
  | "relationshipMissing"
  | "moneyIsApproximate"
  | "codeStoredAsNumber"
  | "dateStoredAsText"
  | "numberStoredAsText"
  | "flagStoredAsText"
  | "foreignKeyWithoutIndex"
  | "indexRedundant"
  | "columnsRepeated"
  | "listInColumn"
  | "detailCopied";

/** Warnings usually cause trouble later. Suggestions depend on how the data is used. */
export type DesignSeverity = "warning" | "suggestion";

/** A change that settles a finding. Findings without one need a decision that only a person can make. */
type DesignFix =
  | { kind: "addPrimaryKey" }
  | { kind: "useAsPrimaryKey"; columnId: string }
  | { kind: "reference"; columnId: string; targetTableId: string; targetColumnId: string }
  | { kind: "changeType"; columnId: string; type: ColumnType }
  | { kind: "addIndex"; columnIds: string[] }
  | { kind: "removeIndex"; indexId: string };

export interface DesignFinding {
  code: DesignFindingCode;
  severity: DesignSeverity;
  tableId: string;
  /** The columns concerned, or none when the whole table is. */
  columnIds: string[];
  fix: DesignFix | null;
}

const SEVERITIES: Record<DesignFindingCode, DesignSeverity> = {
  primaryKeyMissing: "warning",
  relationshipMissing: "warning",
  moneyIsApproximate: "warning",
  codeStoredAsNumber: "warning",
  dateStoredAsText: "warning",
  numberStoredAsText: "suggestion",
  flagStoredAsText: "suggestion",
  foreignKeyWithoutIndex: "suggestion",
  indexRedundant: "suggestion",
  columnsRepeated: "suggestion",
  listInColumn: "suggestion",
  detailCopied: "suggestion",
};

/** Words that reveal what a column holds, in the languages of the interface. */
const MONEY_WORDS = new Set(
  "price cost amount total subtotal fee salary balance fiyat tutar ucret maas bakiye".split(" "),
);
const CODE_WORDS = new Set("phone telephone mobile zip zipcode postcode iban telefon".split(" "));
const DATE_WORDS = new Set("date birthday birthdate deadline tarih tarihi".split(" "));
const COUNT_WORDS = new Set("quantity qty count age year stock adet miktar yas".split(" "));
const FLAG_PREFIXES = new Set(["is", "has", "can"]);
const NUMBERED_NAME = /^(.*\D)_?(\d+)$/;

function wordsOf(name: string): string[] {
  return name
    .replace(/(\p{Ll})(\p{Lu})/gu, "$1_$2")
    .toLowerCase()
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean);
}

type TypeProblem = [code: DesignFindingCode, type: ColumnType];

function typeProblem({ name, type }: Column): TypeProblem | null {
  const words = wordsOf(name);
  const last = words.at(-1) ?? "";
  const family = typeFamily(type);

  if (MONEY_WORDS.has(last) && (type.name === "real" || type.name === "double")) {
    return ["moneyIsApproximate", createColumnType("decimal")];
  }
  if ((CODE_WORDS.has(last) || words.slice(-2).join(" ") === "postal code") && family === "integer") {
    return ["codeStoredAsNumber", { name: "varchar", length: 32 }];
  }
  if (family !== "text") return null;
  if (words.length > 1 && last === "at") return ["dateStoredAsText", createColumnType("timestamp")];
  if (DATE_WORDS.has(last)) return ["dateStoredAsText", createColumnType("date")];
  if (MONEY_WORDS.has(last)) return ["numberStoredAsText", createColumnType("decimal")];
  if (COUNT_WORDS.has(last)) return ["numberStoredAsText", createColumnType("integer")];
  if (words.length > 1 && FLAG_PREFIXES.has(words[0] ?? "")) {
    return ["flagStoredAsText", createColumnType("boolean")];
  }
  return null;
}

type Report = (code: DesignFindingCode, columnIds: string[], fix?: DesignFix) => void;

function inspectPrimaryKey(table: Table, report: Report): void {
  if (table.columns.length === 0 || table.primaryKey.length > 0) return;
  const id = table.columns.find((column) => normalizeName(column.name) === "id");
  report(
    "primaryKeyMissing",
    [],
    id ? { kind: "useAsPrimaryKey", columnId: id.id } : { kind: "addPrimaryKey" },
  );
}

function inspectTypes(table: Table, report: Report): void {
  for (const column of table.columns) {
    if (foreignKeyOf(table, column.id) || Object.keys(column.nativeTypes).length > 0) continue;
    const problem = typeProblem(column);
    if (!problem) continue;
    const [code, type] = problem;
    report(code, [column.id], { kind: "changeType", columnId: column.id, type });
  }
}

/** Finds columns such as `customer_id` that name another table without referring to it. */
function inspectReferences(document: SchemaDocument, table: Table, report: Report): void {
  for (const column of table.columns) {
    const [, base] = /^(.+)_id$/.exec(normalizeName(column.name)) ?? [];
    if (!base || foreignKeyOf(table, column.id)) continue;
    const target = document.tables.find(
      ({ id, name }) =>
        id !== table.id && [normalizeName(name), singularize(normalizeName(name))].includes(base),
    );
    const [targetColumnId, ...others] = target?.primaryKey ?? [];
    if (!target || !targetColumnId || others.length > 0) continue;
    if (dependsOn(document, target.id, targetColumnId, table.id, column.id)) continue;
    report("relationshipMissing", [column.id], {
      kind: "reference",
      columnId: column.id,
      targetTableId: target.id,
      targetColumnId,
    });
  }
}

function startsWith(columnIds: readonly string[], prefix: readonly string[]): boolean {
  return prefix.every((id, index) => columnIds[index] === id);
}

function inspectIndexes(table: Table, report: Report): void {
  const keys = [table.primaryKey, ...table.uniques.map((set) => set.columnIds)];
  const indexed = [...keys, ...table.indexes.map((set) => set.columnIds)];

  for (const key of table.foreignKeys) {
    const columnIds = key.columns.map((pair) => pair.columnId);
    const isCovered = indexed.some((set) =>
      columnIds.every((id) => set.slice(0, columnIds.length).includes(id)),
    );
    if (!isCovered) report("foreignKeyWithoutIndex", columnIds, { kind: "addIndex", columnIds });
  }

  table.indexes.forEach(({ id, columnIds }, position) => {
    const isRedundant =
      keys.some((set) => startsWith(set, columnIds)) ||
      table.indexes.some(
        (other, otherPosition) =>
          otherPosition !== position &&
          startsWith(other.columnIds, columnIds) &&
          (other.columnIds.length > columnIds.length || otherPosition < position),
      );
    if (isRedundant) report("indexRedundant", columnIds, { kind: "removeIndex", indexId: id });
  });
}

function inspectRepetition(document: SchemaDocument, table: Table, report: Report): void {
  const numbered = new Map<string, string[]>();
  for (const column of table.columns) {
    const [, stem] = NUMBERED_NAME.exec(normalizeName(column.name)) ?? [];
    if (stem) numbered.set(stem, [...(numbered.get(stem) ?? []), column.id]);
  }
  for (const columnIds of numbered.values()) {
    if (columnIds.length > 1) report("columnsRepeated", columnIds);
  }

  const otherTableNames = new Set(
    document.tables.filter(({ id }) => id !== table.id).map(({ name }) => normalizeName(name)),
  );
  for (const { id, name, type } of table.columns) {
    const isList = /_(ids|list)$/.test(normalizeName(name)) || otherTableNames.has(normalizeName(name));
    if (typeFamily(type) === "text" && isList) report("listInColumn", [id]);
  }
}

/** Finds details such as `customer_email` that the referenced table already holds. */
function inspectCopies(document: SchemaDocument, table: Table, report: Report): void {
  for (const key of table.foreignKeys) {
    const parent = findTable(document, key.targetTableId);
    if (!parent || parent.id === table.id) continue;
    const prefix = singularize(normalizeName(parent.name));
    const details = parent.columns.filter(({ id }) => !parent.primaryKey.includes(id));
    const copies = new Set(details.map(({ name }) => `${prefix}_${normalizeName(name)}`));
    for (const column of table.columns) {
      if (!foreignKeyOf(table, column.id) && copies.has(normalizeName(column.name))) {
        report("detailCopied", [column.id]);
      }
    }
  }
}

/** Reviews how well a design will hold up. Problems that make it invalid come from `validateSchema`. */
export function inspectDesign(document: SchemaDocument): DesignFinding[] {
  return document.tables.flatMap((table) => {
    const findings: DesignFinding[] = [];
    const report: Report = (code, columnIds, fix) =>
      findings.push({ code, severity: SEVERITIES[code], tableId: table.id, columnIds, fix: fix ?? null });

    inspectPrimaryKey(table, report);
    inspectReferences(document, table, report);
    inspectTypes(table, report);
    inspectIndexes(table, report);
    inspectRepetition(document, table, report);
    inspectCopies(document, table, report);
    return findings;
  });
}

/** `newId` identifies the column, index or foreign key that a fix may add. */
function applyFix(
  document: SchemaDocument,
  { tableId, fix }: Pick<DesignFinding, "tableId" | "fix">,
  newId: string,
): SchemaDocument {
  switch (fix?.kind) {
    case "addPrimaryKey": {
      const added = addColumn(document, tableId, { id: newId, name: "id" });
      const keyed = setPrimaryKey(added, tableId, [newId]);
      const typed = updateColumn(keyed, tableId, newId, { type: createColumnType("bigint") });
      return updateColumn(typed, tableId, newId, { autoIncrement: true });
    }
    case "useAsPrimaryKey":
      return setPrimaryKey(document, tableId, [fix.columnId]);
    case "reference":
      return referenceColumn(document, tableId, fix.columnId, {
        id: newId,
        tableId: fix.targetTableId,
        columnId: fix.targetColumnId,
      });
    case "changeType":
      return updateColumn(document, tableId, fix.columnId, { type: fix.type });
    case "addIndex":
      return saveColumnSet(document, tableId, "indexes", { id: newId, columnIds: fix.columnIds });
    case "removeIndex":
      return removeColumnSet(document, tableId, "indexes", fix.indexId);
    default:
      return document;
  }
}

function isSameFinding(a: DesignFinding, b: DesignFinding): boolean {
  return a.code === b.code && a.tableId === b.tableId && a.columnIds.join() === b.columnIds.join();
}

/** Applies the available fixes, skipping findings that the design no longer has. */
export function fixFindings(document: SchemaDocument, findings: readonly DesignFinding[]): SchemaDocument {
  return findings.reduce((current, finding) => {
    const open = inspectDesign(current).find((candidate) => isSameFinding(candidate, finding));
    return open ? applyFix(current, open, createId()) : current;
  }, document);
}
