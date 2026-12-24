import type { Dialect } from "@schemapilot/schema-core";

/** Product names, which are the same in every interface language. */
export const DIALECT_NAMES: Record<Dialect, string> = {
  postgresql: "PostgreSQL",
  mysql: "MySQL",
  sqlite: "SQLite",
};
