import type { Dialect, SchemaDocument } from "@schemapilot/schema-core";
import { generateSql, type GeneratedSql } from "@schemapilot/sql-engine";
import { useEditor } from "@/features/editor/editor-context";
import { useSettledDocument } from "@/features/editor/use-settled-document";

const results = new WeakMap<SchemaDocument, Map<Dialect, GeneratedSql>>();

/** Documents never change in place, so every view of one document can share the result. */
export function generateOnce(document: SchemaDocument, dialect: Dialect): GeneratedSql {
  const byDialect = results.get(document) ?? new Map<Dialect, GeneratedSql>();
  results.set(document, byDialect);
  const result = byDialect.get(dialect) ?? generateSql(document, dialect);
  byDialect.set(dialect, result);
  return result;
}

/** For display. Actions that use the SQL call `generateOnce` with the current design instead. */
export function useGeneratedSql(): GeneratedSql {
  const document = useSettledDocument();
  const dialect = useEditor((state) => state.dialect);
  return generateOnce(document, dialect);
}
