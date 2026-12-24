import { typeFamily } from "./data-types";
import type { Column, ColumnDefault, ForeignKey, SchemaDocument, Table } from "./model";

export type Cardinality = "oneToOne" | "oneToMany" | "manyToMany";

export function findTable(document: SchemaDocument, tableId: string): Table | undefined {
  return document.tables.find((table) => table.id === tableId);
}

export function findColumn(table: Table, columnId: string): Column | undefined {
  return table.columns.find((column) => column.id === columnId);
}

function isSameSet(a: readonly string[], b: readonly string[]): boolean {
  return a.length === b.length && a.every((id) => b.includes(id));
}

export function isUnique(table: Table, columnIds: readonly string[]): boolean {
  return (
    isSameSet(table.primaryKey, columnIds) || table.uniques.some((set) => isSameSet(set.columnIds, columnIds))
  );
}

/** The foreign key that decides this column's type, if there is one. */
export function foreignKeyOf(table: Table, columnId: string): ForeignKey | undefined {
  return table.foreignKeys.find((key) => key.columns.some((pair) => pair.columnId === columnId));
}

export function foreignKeyCardinality(
  table: Table,
  foreignKey: ForeignKey,
): Exclude<Cardinality, "manyToMany"> {
  return isUnique(
    table,
    foreignKey.columns.map((pair) => pair.columnId),
  )
    ? "oneToOne"
    : "oneToMany";
}

export function isForeignKeyOptional(table: Table, foreignKey: ForeignKey): boolean {
  return foreignKey.columns.some(({ columnId }) => findColumn(table, columnId)?.nullable);
}

/** The two sides of a many-to-many relationship, or null when the table is not a plain junction. */
export function junctionSides(table: Table): [ForeignKey, ForeignKey] | null {
  const [first, second, ...others] = table.foreignKeys;
  return table.isJunction && first && second && others.length === 0 ? [first, second] : null;
}

/** True when a junction table holds only its two keys, so replacing it loses no other data. */
export function isBareJunction(table: Table): boolean {
  return (
    junctionSides(table) !== null &&
    table.checks.length === 0 &&
    table.columns.every((column) => foreignKeyOf(table, column.id) !== undefined)
  );
}

export function canAutoIncrement(table: Table, column: Column): boolean {
  return (
    typeFamily(column.type) === "integer" &&
    isSameSet(table.primaryKey, [column.id]) &&
    foreignKeyOf(table, column.id) === undefined
  );
}

const DEFAULT_KINDS_BY_FAMILY = {
  date: ["literal", "now", "expression"],
  uuid: ["literal", "uuid", "expression"],
} as const satisfies Record<string, readonly ColumnDefault["kind"][]>;

export function allowedDefaultKinds(column: Pick<Column, "type">): readonly ColumnDefault["kind"][] {
  const family = typeFamily(column.type);
  return family === "date" || family === "uuid" ? DEFAULT_KINDS_BY_FAMILY[family] : ["literal", "expression"];
}

export interface ReferenceTarget {
  table: Table;
  column: Column;
}

/** Columns that a single-column foreign key may point to. */
export function referenceTargets(document: SchemaDocument): ReferenceTarget[] {
  return document.tables.flatMap((table) =>
    table.columns.filter((column) => isUnique(table, [column.id])).map((column) => ({ table, column })),
  );
}
