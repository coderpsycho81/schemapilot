import type { Column, Dialect } from "@schemapilot/schema-core";
import { ADAPTERS } from "./dialects";

/** The type a column gets when no exact type is set. PostgreSQL enums are shown by their generic name. */
export function generatedType({ type }: Pick<Column, "type">, dialect: Dialect): string {
  return ADAPTERS[dialect].typeName(type, "ENUM");
}

/** The default that gives each row a random UUID. */
export function randomUuidDefault(dialect: Dialect): string {
  return ADAPTERS[dialect].randomUuid;
}
