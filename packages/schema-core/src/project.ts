import { z } from "zod";
import { DIALECTS } from "./data-types";
import { documentSchema, EMPTY_DOCUMENT } from "./model";

const FORMAT_VERSION = 2;

const projectSchema = z.strictObject({
  formatVersion: z.literal(FORMAT_VERSION),
  id: z.string().min(1),
  name: z.string().min(1),
  dialect: z.enum(DIALECTS),
  createdAt: z.iso.datetime(),
  updatedAt: z.iso.datetime(),
  document: documentSchema,
});

export type Project = z.infer<typeof projectSchema>;

const versionOneSchema = z.looseObject({
  formatVersion: z.literal(1),
  document: z.looseObject({
    tables: z.array(z.looseObject({ columns: z.array(z.looseObject({})) })),
  }),
});

/** Brings data saved by earlier versions up to date. Anything else is returned unchanged. */
function migrate(value: unknown): unknown {
  const { success, data } = versionOneSchema.safeParse(value);
  if (!success) return value;
  const tables = data.document.tables.map((table) => ({
    ...table,
    checks: [],
    columns: table.columns.map((column) => ({ ...column, nativeTypes: {} })),
  }));
  return {
    ...data,
    formatVersion: FORMAT_VERSION,
    dialect: "postgresql",
    document: { ...data.document, tables },
  };
}

export function createProject(name: string): Project {
  const now = new Date().toISOString();
  return {
    formatVersion: FORMAT_VERSION,
    id: crypto.randomUUID(),
    name,
    dialect: "postgresql",
    createdAt: now,
    updatedAt: now,
    document: EMPTY_DOCUMENT,
  };
}

/** Validates untrusted project data, returning null when it is not a usable project. */
export function parseProject(value: unknown): Project | null {
  const result = projectSchema.safeParse(migrate(value));
  return result.success ? result.data : null;
}
