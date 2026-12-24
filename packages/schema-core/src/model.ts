import { z } from "zod";
import { columnTypeSchema, DIALECTS } from "./data-types";

const idSchema = z.string().min(1);

export const REFERENTIAL_ACTIONS = ["noAction", "restrict", "cascade", "setNull"] as const;

const columnDefaultSchema = z.discriminatedUnion("kind", [
  z.strictObject({ kind: z.literal("literal"), value: z.string() }),
  z.strictObject({ kind: z.literal("now") }),
  z.strictObject({ kind: z.literal("uuid") }),
  z.strictObject({ kind: z.literal("expression"), sql: z.string() }),
]);

const columnSchema = z.strictObject({
  id: idSchema,
  name: z.string(),
  type: columnTypeSchema,
  /** Exact types that replace the generated one in a single database. */
  nativeTypes: z.partialRecord(z.enum(DIALECTS), z.string()),
  nullable: z.boolean(),
  autoIncrement: z.boolean(),
  default: columnDefaultSchema.nullable(),
  description: z.string(),
});

const columnSetSchema = z.strictObject({
  id: idSchema,
  columnIds: z.array(idSchema).min(1),
});

const foreignKeySchema = z.strictObject({
  id: idSchema,
  targetTableId: idSchema,
  columns: z.array(z.strictObject({ columnId: idSchema, targetColumnId: idSchema })).min(1),
  onDelete: z.enum(REFERENTIAL_ACTIONS),
  onUpdate: z.enum(REFERENTIAL_ACTIONS),
});

const checkSchema = z.strictObject({ id: idSchema, expression: z.string() });

const tableSchema = z.strictObject({
  id: idSchema,
  name: z.string(),
  description: z.string(),
  /** Marks a table that was created to hold a many-to-many relationship. */
  isJunction: z.boolean(),
  columns: z.array(columnSchema),
  primaryKey: z.array(idSchema),
  uniques: z.array(columnSetSchema),
  indexes: z.array(columnSetSchema),
  foreignKeys: z.array(foreignKeySchema),
  checks: z.array(checkSchema),
});

const positionSchema = z.strictObject({ x: z.number(), y: z.number() });

export const documentSchema = z
  .strictObject({
    tables: z.array(tableSchema),
    layout: z.record(idSchema, positionSchema),
  })
  .superRefine(({ tables, layout }, context) => {
    const report = (message: string) => context.addIssue({ code: "custom", message });
    const columnsByTable = new Map(
      tables.map((table) => [table.id, new Set(table.columns.map((column) => column.id))]),
    );

    if (columnsByTable.size !== tables.length) report("Table ids must be unique");
    for (const tableId of Object.keys(layout)) {
      if (!columnsByTable.has(tableId)) report(`Layout refers to missing table ${tableId}`);
    }

    for (const table of tables) {
      const columnIds = columnsByTable.get(table.id);
      if (columnIds?.size !== table.columns.length) report(`Column ids must be unique in table ${table.id}`);
      if (!Object.hasOwn(layout, table.id)) report(`Table ${table.id} has no position`);

      const references = [
        ...table.primaryKey,
        ...[...table.uniques, ...table.indexes].flatMap((set) => set.columnIds),
        ...table.foreignKeys.flatMap((key) => key.columns.map((pair) => pair.columnId)),
      ];
      for (const columnId of references) {
        if (!columnIds?.has(columnId)) report(`Table ${table.id} refers to missing column ${columnId}`);
      }
      for (const key of table.foreignKeys) {
        const targetColumnIds = columnsByTable.get(key.targetTableId);
        for (const { targetColumnId } of key.columns) {
          if (!targetColumnIds?.has(targetColumnId)) report(`Foreign key ${key.id} has a missing target`);
        }
      }
    }
  });

export type SchemaDocument = z.infer<typeof documentSchema>;
export type Table = z.infer<typeof tableSchema>;
export type Column = z.infer<typeof columnSchema>;
export type ColumnDefault = z.infer<typeof columnDefaultSchema>;
export type ColumnSet = z.infer<typeof columnSetSchema>;
export type Check = z.infer<typeof checkSchema>;
export type ForeignKey = z.infer<typeof foreignKeySchema>;
export type ReferentialAction = (typeof REFERENTIAL_ACTIONS)[number];
export type Position = z.infer<typeof positionSchema>;

export const EMPTY_DOCUMENT: SchemaDocument = { tables: [], layout: {} };
