"use client";

import { editWithSql, type ImportReport, type SqlEdit } from "@schemapilot/sql-import";
import { useState } from "react";
import { useTranslations } from "use-intl";
import { Button } from "@/components/ui/button";
import { Dialog, DialogActions } from "@/components/ui/dialog";
import { placeBelow } from "@/features/editor/add-design";
import { useEditor, useEditorStore } from "@/features/editor/editor-context";
import { ReportList } from "@/features/import/report-list";
import { DIALECT_NAMES } from "./dialect-names";
import SqlCode from "./sql-code";
import { SqlChanges } from "./sql-changes";

type Step =
  | { name: "edit"; problem: { reports: ImportReport[] } | "noChanges" | null }
  | { name: "review"; edit: SqlEdit };

/** Edits the generated SQL as text. The design changes only after the differences are confirmed. */
export default function SqlEditDialog({ sql, onClose }: { sql: string; onClose: () => void }) {
  const t = useTranslations("sqlEdit");
  const store = useEditorStore();
  const dialect = useEditor((state) => state.dialect);
  const [text, setText] = useState(sql);
  const [step, setStep] = useState<Step>({ name: "edit", problem: null });
  const [isLeaving, setIsLeaving] = useState(false);

  function review() {
    const edit = editWithSql(store.getState().document, text, dialect);
    if (!edit) return;
    const mistakes = edit.reports.filter(({ code }) => code === "syntax");
    if (mistakes.length > 0) setStep({ name: "edit", problem: { reports: mistakes } });
    else if (edit.changes.length === 0 && edit.reports.length === 0)
      setStep({ name: "edit", problem: "noChanges" });
    else setStep({ name: "review", edit });
  }

  function apply({ document, addedTableIds }: SqlEdit) {
    store.getState().edit(() => placeBelow(document, addedTableIds));
    onClose();
  }

  function leave() {
    if (text === sql) onClose();
    else setIsLeaving(true);
  }

  const leavingActions = (
    <>
      <p role="alert" className="mr-auto self-center text-[13px]">
        {t("discardQuestion")}
      </p>
      <Button variant="outline" autoFocus onClick={() => setIsLeaving(false)}>
        {t("keepEditing")}
      </Button>
      <Button variant="danger" onClick={onClose}>
        {t("discard")}
      </Button>
    </>
  );

  if (step.name === "review") {
    const { edit } = step;
    return (
      <Dialog open wide onClose={leave} title={t("reviewTitle")} description={t("reviewHint")}>
        <div className="grid gap-4 text-[13px] leading-relaxed">
          {edit.changes.length > 0 ? <SqlChanges changes={edit.changes} /> : <p>{t("noChanges")}</p>}
          {edit.reports.length > 0 && (
            <section className="rounded-lg border bg-card p-3">
              <h3 className="mb-2 font-semibold">{t("notKept")}</h3>
              <ReportList reports={edit.reports} />
            </section>
          )}
        </div>
        <DialogActions>
          {isLeaving ? (
            leavingActions
          ) : (
            <>
              <Button variant="outline" onClick={() => setStep({ name: "edit", problem: null })}>
                {t("back")}
              </Button>
              <Button disabled={edit.changes.length === 0} onClick={() => apply(edit)}>
                {t("apply")}
              </Button>
            </>
          )}
        </DialogActions>
      </Dialog>
    );
  }

  return (
    <Dialog
      open
      wide
      onClose={leave}
      title={t("title")}
      description={t("description", { dialect: DIALECT_NAMES[dialect] })}
    >
      <div className="h-[50dvh] min-h-40 overflow-hidden rounded-lg border bg-card">
        <SqlCode value={text} dialect={dialect} label={t("label")} onChange={setText} />
      </div>
      <div role="status" className="mt-3 text-[13px] empty:hidden">
        {step.problem === "noChanges" && <p>{t("noChanges")}</p>}
        {step.problem !== null && step.problem !== "noChanges" && (
          <ReportList reports={step.problem.reports} />
        )}
      </div>
      <DialogActions>
        {isLeaving ? leavingActions : <Button onClick={review}>{t("review")}</Button>}
      </DialogActions>
    </Dialog>
  );
}
