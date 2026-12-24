"use client";

import type { Table } from "@schemapilot/schema-core";
import { useTranslations } from "use-intl";
import { useEditor } from "../editor-context";
import { useIssueText } from "../use-issue-text";

/** Lists what must be fixed in a table, or in one of its relationships only. */
export function IssueList({ table, foreignKeyId }: { table: Table; foreignKeyId?: string }) {
  const t = useTranslations("issues");
  const describe = useIssueText();
  const issues = useEditor((state) => state.issues).filter(
    (issue) => issue.tableId === table.id && (!foreignKeyId || issue.foreignKeyId === foreignKeyId),
  );
  if (issues.length === 0) return null;

  return (
    <div role="status" className="rounded-lg border border-danger/50 bg-danger/8 px-3 py-2">
      <p className="text-xs font-semibold text-danger">{t("heading")}</p>
      <ul className="mt-1 grid gap-1 text-[13px]">
        {issues.map((issue) => (
          <li key={`${issue.code}-${issue.columnId ?? issue.foreignKeyId ?? ""}`} className="break-words">
            {describe(issue)}
          </li>
        ))}
      </ul>
    </div>
  );
}
