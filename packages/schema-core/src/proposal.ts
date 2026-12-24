import { z } from "zod";
import {
  addColumn,
  addTable,
  connectTables,
  createId,
  setColumnUnique,
  updateColumn,
  updateTable,
} from "./commands";
import { COLUMN_TYPE_NAMES, columnTypeSchema, createColumnType, type ColumnType } from "./data-types";
import { EMPTY_DOCUMENT, type SchemaDocument } from "./model";
import { normalizeName, singularize, uniqueName } from "./names";

export const MAX_PROPOSED_TABLES = 40;
const MAX_PROPOSED_COLUMNS = 60;
const MAX_TEXT_LENGTH = 2000;

const nameSchema = z.string().trim().min(1).max(63);
const textSchema = z.string().max(MAX_TEXT_LENGTH);

const proposedColumnSchema = z.object({
  name: nameSchema,
  type: z.enum(COLUMN_TYPE_NAMES),
  /** For varchar and char. */
  length: z.int().nullable(),
  /** For decimal. */
  precision: z.int().nullable(),
  scale: z.int().nullable(),
  /** For enum. */
  values: z.array(z.string()).nullable(),
  nullable: z.boolean(),
  unique: z.boolean(),
  description: textSchema,
});

const proposalSchema = z
  .object({
    summary: textSchema,
    tables: z
      .array(
        z.object({
          name: nameSchema,
          description: textSchema,
          columns: z.array(proposedColumnSchema).max(MAX_PROPOSED_COLUMNS),
        }),
      )
      .min(1)
      .max(MAX_PROPOSED_TABLES),
    relationships: z.array(
      z.object({
        parent: nameSchema,
        child: nameSchema,
        cardinality: z.enum(["oneToOne", "oneToMany", "manyToMany"]),
      }),
    ),
    decisions: z.array(textSchema),
  })
  .refine(({ tables, relationships }) => {
    const names = new Set(tables.map((table) => normalizeName(table.name)));
    const isKnown = (name: string) => names.has(normalizeName(name));
    return (
      names.size === tables.length &&
      relationships.every(({ parent, child }) => isKnown(parent) && isKnown(child))
    );
  });

/**
 * A suggested design that has not been applied. Tables leave out their `id` key and the columns that
 * relationships add, because both are created the same way as in the editor.
 */
export type SchemaProposal = z.infer<typeof proposalSchema>;
type ProposedColumn = z.infer<typeof proposedColumnSchema>;

/** Validates untrusted proposal data, returning null when it cannot be used. */
export function parseProposal(value: unknown): SchemaProposal | null {
  const result = proposalSchema.safeParse(value);
  return result.success ? result.data : null;
}

function columnType({ type, length, precision, scale, values }: ProposedColumn): ColumnType {
  const fallback = createColumnType(type);
  const settings = { length, precision, scale, values };
  const given = Object.entries(fallback).map(([key, value]) => [
    key,
    settings[key as keyof typeof settings] ?? value,
  ]);
  const parsed = columnTypeSchema.safeParse(Object.fromEntries(given));
  return parsed.success ? parsed.data : fallback;
}

/** Builds the proposed tables as a design of their own, avoiding the given names. */
export function buildProposal(proposal: SchemaProposal, takenNames: readonly string[]): SchemaDocument {
  const names = [...takenNames];
  const idsByName = new Map<string, string>();
  const generatedNames = (tableName: string) =>
    new Set([
      "id",
      ...proposal.relationships
        .filter(
          ({ child, cardinality }) => cardinality !== "manyToMany" && normalizeName(child) === tableName,
        )
        .map(({ parent }) =>
          normalizeName(parent) === tableName ? "parent_id" : `${singularize(normalizeName(parent))}_id`,
        ),
    ]);

  const tables = proposal.tables.reduce((document, table) => {
    const id = createId();
    const name = uniqueName(table.name, names);
    names.push(name);
    idsByName.set(normalizeName(table.name), id);
    const generated = generatedNames(normalizeName(table.name));
    const added = addTable(document, { id, name, position: { x: 0, y: 0 } });

    return table.columns
      .filter((column) => !generated.has(normalizeName(column.name)))
      .reduce(
        (current, column) => {
          const columnId = createId();
          const { nullable, description } = column;
          const named = addColumn(current, id, { id: columnId, name: column.name });
          const updated = updateColumn(named, id, columnId, {
            type: columnType(column),
            nullable,
            description,
          });
          return column.unique ? setColumnUnique(updated, id, columnId, true) : updated;
        },
        updateTable(added, id, { description: table.description }),
      );
  }, EMPTY_DOCUMENT);

  const connected = proposal.relationships.reduce((document, { parent, child, cardinality }) => {
    const parentTableId = idsByName.get(normalizeName(parent));
    const childTableId = idsByName.get(normalizeName(child));
    if (!parentTableId || !childTableId) return document;
    return connectTables(document, { id: createId(), parentTableId, childTableId, cardinality });
  }, tables);

  return connected.tables
    .filter((table) => table.isJunction)
    .reduce((document, { id, name }) => {
      const others = document.tables.filter((table) => table.id !== id).map((table) => table.name);
      return updateTable(document, id, { name: uniqueName(name, [...takenNames, ...others]) });
    }, connected);
}
