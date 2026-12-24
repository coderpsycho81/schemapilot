import { z } from "zod";

/** The databases a schema can be generated for. */
export const DIALECTS = ["postgresql", "mysql", "sqlite"] as const;
export type Dialect = (typeof DIALECTS)[number];

export const MAX_VARCHAR_LENGTH = 65_535;
export const MAX_CHAR_LENGTH = 255;
export const MAX_DECIMAL_PRECISION = 65;
export const MAX_DECIMAL_SCALE = 30;

export const SIMPLE_TYPE_NAMES = [
  "smallint",
  "integer",
  "bigint",
  "real",
  "double",
  "boolean",
  "text",
  "date",
  "time",
  "timestamp",
  "timestamptz",
  "uuid",
  "json",
  "binary",
] as const;

export const columnTypeSchema = z.discriminatedUnion("name", [
  z.strictObject({ name: z.enum(SIMPLE_TYPE_NAMES) }),
  z.strictObject({ name: z.literal("varchar"), length: z.int().min(1).max(MAX_VARCHAR_LENGTH) }),
  z.strictObject({ name: z.literal("char"), length: z.int().min(1).max(MAX_CHAR_LENGTH) }),
  z
    .strictObject({
      name: z.literal("decimal"),
      precision: z.int().min(1).max(MAX_DECIMAL_PRECISION),
      scale: z.int().min(0).max(MAX_DECIMAL_SCALE),
    })
    .refine((type) => type.scale <= type.precision),
  z.strictObject({ name: z.literal("enum"), values: z.array(z.string()) }),
]);

export type ColumnType = z.infer<typeof columnTypeSchema>;
export type ColumnTypeName = ColumnType["name"];

export type TypeFamily =
  "integer" | "number" | "boolean" | "text" | "date" | "uuid" | "json" | "binary" | "enum";

const FAMILIES: Record<ColumnTypeName, TypeFamily> = {
  smallint: "integer",
  integer: "integer",
  bigint: "integer",
  decimal: "number",
  real: "number",
  double: "number",
  boolean: "boolean",
  varchar: "text",
  char: "text",
  text: "text",
  enum: "enum",
  date: "date",
  time: "date",
  timestamp: "date",
  timestamptz: "date",
  uuid: "uuid",
  json: "json",
  binary: "binary",
};

export const COLUMN_TYPE_NAMES = Object.keys(FAMILIES) as ColumnTypeName[];

export function typeFamily(type: ColumnType): TypeFamily {
  return FAMILIES[type.name];
}

export function createColumnType(name: ColumnTypeName): ColumnType {
  switch (name) {
    case "varchar":
      return { name, length: 255 };
    case "char":
      return { name, length: 1 };
    case "decimal":
      return { name, precision: 10, scale: 2 };
    case "enum":
      return { name, values: [] };
    default:
      return { name };
  }
}

export function isSameType(a: ColumnType, b: ColumnType): boolean {
  if (a.name === "enum" && b.name === "enum") {
    return a.values.length === b.values.length && a.values.every((value, index) => value === b.values[index]);
  }
  return formatColumnType(a) === formatColumnType(b);
}

/** A compact, dialect-neutral label such as `varchar(255)`. */
export function formatColumnType(type: ColumnType): string {
  switch (type.name) {
    case "varchar":
    case "char":
      return `${type.name}(${type.length})`;
    case "decimal":
      return `decimal(${type.precision},${type.scale})`;
    default:
      return type.name;
  }
}
