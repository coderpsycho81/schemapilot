import { isSameType, type ColumnType } from "./data-types";
import { isDefaultLiteral } from "./default-values";
import { hasControlCharacter, isContainedExpression, isEnumValue, isNativeType } from "./expressions";
import type { Column, SchemaDocument, Table } from "./model";
import { MAX_NAME_BYTES, nameByteLength, normalizeName } from "./names";
import { findColumn, findTable, isUnique } from "./queries";

export type SchemaIssueCode =
  | "tableNameMissing"
  | "tableNameTooLong"
  | "tableNameDuplicate"
  | "tableNameInvalid"
  | "tableWithoutColumns"
  | "columnNameMissing"
  | "columnNameTooLong"
  | "columnNameDuplicate"
  | "columnNameInvalid"
  | "enumWithoutValues"
  | "enumValueInvalid"
  | "enumValueDuplicate"
  | "nativeTypeInvalid"
  | "defaultInvalid"
  | "defaultExpressionInvalid"
  | "checkInvalid"
  | "foreignKeyTargetNotUnique"
  | "foreignKeyTypeMismatch"
  | "setNullOnRequiredColumn";

/** A problem that would make the schema invalid in a database. */
export interface SchemaIssue {
  code: SchemaIssueCode;
  tableId: string;
  columnId?: string;
  foreignKeyId?: string;
}

function countNames(names: string[]): Map<string, number> {
  const counts = new Map<string, number>();
  for (const name of names.map(normalizeName)) counts.set(name, (counts.get(name) ?? 0) + 1);
  return counts;
}

type NameProblem = "Missing" | "Invalid" | "TooLong" | "Duplicate";

function nameProblem(name: string, counts: Map<string, number>): NameProblem | null {
  if (name.trim() === "") return "Missing";
  if (hasControlCharacter(name)) return "Invalid";
  if (nameByteLength(name) > MAX_NAME_BYTES) return "TooLong";
  return (counts.get(normalizeName(name)) ?? 0) > 1 ? "Duplicate" : null;
}

function enumProblem(type: ColumnType): SchemaIssueCode | null {
  if (type.name !== "enum") return null;
  if (type.values.length === 0) return "enumWithoutValues";
  if (!type.values.every(isEnumValue)) return "enumValueInvalid";
  return new Set(type.values.map(normalizeName)).size < type.values.length ? "enumValueDuplicate" : null;
}

function defaultProblem({ type, default: value }: Column): SchemaIssueCode | null {
  if (value?.kind === "literal" && !isDefaultLiteral(type, value.value)) return "defaultInvalid";
  if (value?.kind === "expression" && !isContainedExpression(value.sql)) return "defaultExpressionInvalid";
  return null;
}

function columnProblems(column: Column, nameCounts: Map<string, number>): SchemaIssueCode[] {
  const name = nameProblem(column.name, nameCounts);
  const hasInvalidType = Object.values(column.nativeTypes).some((type) => !isNativeType(type));
  return [
    name && (`columnName${name}` as const),
    enumProblem(column.type),
    hasInvalidType ? ("nativeTypeInvalid" as const) : null,
    defaultProblem(column),
  ].filter((code) => code !== null);
}

function foreignKeyIssues(document: SchemaDocument, table: Table): SchemaIssue[] {
  return table.foreignKeys.flatMap((key) => {
    const target = findTable(document, key.targetTableId);
    if (!target) return [];
    const codes = new Set<SchemaIssueCode>();
    const targetColumnIds = key.columns.map((pair) => pair.targetColumnId);
    if (!isUnique(target, targetColumnIds)) codes.add("foreignKeyTargetNotUnique");
    for (const pair of key.columns) {
      const column = findColumn(table, pair.columnId);
      const targetColumn = findColumn(target, pair.targetColumnId);
      if (!column || !targetColumn) continue;
      if (!isSameType(column.type, targetColumn.type)) codes.add("foreignKeyTypeMismatch");
      if (!column.nullable && (key.onDelete === "setNull" || key.onUpdate === "setNull")) {
        codes.add("setNullOnRequiredColumn");
      }
    }
    return [...codes].map((code) => ({ code, tableId: table.id, foreignKeyId: key.id }));
  });
}

export function validateSchema(document: SchemaDocument): SchemaIssue[] {
  const tableCounts = countNames(document.tables.map((table) => table.name));

  return document.tables.flatMap((table) => {
    const issues: SchemaIssue[] = [];
    const tableProblem = nameProblem(table.name, tableCounts);
    if (tableProblem) issues.push({ code: `tableName${tableProblem}`, tableId: table.id });
    if (table.columns.length === 0) issues.push({ code: "tableWithoutColumns", tableId: table.id });

    const columnCounts = countNames(table.columns.map((column) => column.name));
    for (const column of table.columns) {
      for (const code of columnProblems(column, columnCounts)) {
        issues.push({ code, tableId: table.id, columnId: column.id });
      }
    }
    if (table.checks.some((check) => !isContainedExpression(check.expression))) {
      issues.push({ code: "checkInvalid", tableId: table.id });
    }
    return [...issues, ...foreignKeyIssues(document, table)];
  });
}
