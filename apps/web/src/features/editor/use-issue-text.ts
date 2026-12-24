import { findColumn, findTable } from "@schemapilot/schema-core";
import type { SqlIssue } from "@schemapilot/sql-engine";
import { useTranslations } from "use-intl";
import { useEditor } from "./editor-context";

/** Explains a problem in the interface language, using the current names from the design. */
export function useIssueText(): (issue: SqlIssue) => string {
  const t = useTranslations("issues");
  const document = useEditor((state) => state.document);

  return (issue) => {
    const table = findTable(document, issue.tableId);
    const foreignKeyId = "foreignKeyId" in issue ? issue.foreignKeyId : undefined;
    const key = table?.foreignKeys.find((candidate) => candidate.id === foreignKeyId);
    return t(issue.code, {
      column: (table && issue.columnId && findColumn(table, issue.columnId)?.name) ?? "",
      target: (key && findTable(document, key.targetTableId)?.name) ?? "",
    });
  };
}
