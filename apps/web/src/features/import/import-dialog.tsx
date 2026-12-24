"use client";

import { DIALECTS, validateSchema, type Dialect, type SchemaDocument } from "@schemapilot/schema-core";
import { parseSql, type ImportReport } from "@schemapilot/sql-import";
import { FileUp } from "lucide-react";
import { useMemo, useRef, useState, type DragEvent, type FormEvent } from "react";
import { useTranslations } from "use-intl";
import { Button } from "@/components/ui/button";
import { Dialog, DialogActions } from "@/components/ui/dialog";
import { Field, Select, Textarea } from "@/components/ui/field";
import { DesignTables } from "@/features/editor/design-tables";
import { DIALECT_NAMES } from "@/features/sql/dialect-names";
import {
  decodeText,
  MAX_IMPORT_BYTES,
  projectNameOf,
  readImport,
  withFreeNames,
  withNewIds,
  type ImportContent,
  type ImportSource,
} from "./read-import";
import { ReportList } from "./report-list";

export interface ImportedDesign {
  name: string | null;
  dialect: Dialect;
  document: SchemaDocument;
  /** False for SQL, which says nothing about where tables belong on the canvas. */
  hasLayout: boolean;
}

type ReadableContent = Exclude<ImportContent, { kind: "error" }>;
type ImportError = "empty" | "notProject" | "tooLarge" | "unreadable";

interface ImportDialogProps {
  /** Whether the result becomes a project of its own or joins the open design. */
  target: "project" | "design";
  defaultDialect: Dialect;
  /** Names that imported tables cannot use. */
  takenNames?: readonly string[];
  onClose: () => void;
  onImport: (result: ImportedDesign) => void;
}

const NO_NAMES: readonly string[] = [];

export default function ImportDialog({
  target,
  defaultDialect,
  takenNames = NO_NAMES,
  onClose,
  onImport,
}: ImportDialogProps) {
  const t = useTranslations("import");
  const [text, setText] = useState("");
  const [error, setError] = useState<ImportError | null>(null);
  const [review, setReview] = useState<{ name: string | null; content: ReadableContent } | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);

  function open(source: ImportSource) {
    const content = readImport(source);
    if (content.kind === "error") {
      setError(content.error);
      return;
    }
    setError(null);
    setReview({ name: source.fileName && projectNameOf(source.fileName), content });
  }

  async function openFile(file: File | undefined) {
    if (!file) return;
    if (file.size > MAX_IMPORT_BYTES) {
      setError("tooLarge");
      return;
    }
    try {
      open({ fileName: file.name, text: decodeText(await file.arrayBuffer()) });
    } catch (reason) {
      console.error("Reading the file failed", reason);
      setError("unreadable");
    }
  }

  if (review) {
    return (
      <ImportReview
        target={target}
        content={review.content}
        name={review.name}
        defaultDialect={defaultDialect}
        takenNames={takenNames}
        onBack={() => setReview(null)}
        onClose={onClose}
        onImport={onImport}
      />
    );
  }

  return (
    <Dialog open wide onClose={onClose} title={t("title")} description={t("description")}>
      <form
        onSubmit={(event: FormEvent) => {
          event.preventDefault();
          open({ fileName: null, text });
        }}
        onDragOver={(event: DragEvent) => event.preventDefault()}
        onDrop={(event: DragEvent) => {
          event.preventDefault();
          void openFile(event.dataTransfer.files[0]);
        }}
      >
        <div className="mb-4 flex flex-wrap items-center gap-3 rounded-lg border border-dashed p-4">
          <Button variant="outline" onClick={() => fileInput.current?.click()}>
            <FileUp aria-hidden />
            {t("chooseFile")}
          </Button>
          <p className="text-xs text-muted-foreground">{t("fileHint")}</p>
          <input
            ref={fileInput}
            type="file"
            hidden
            accept=".sql,.json,.txt,.ddl,.dump"
            aria-label={t("chooseFile")}
            onChange={({ target: input }) => {
              void openFile(input.files?.[0]);
              input.value = "";
            }}
          />
        </div>
        <Field label={t("pasteLabel")}>
          {(id) => (
            <Textarea
              id={id}
              rows={8}
              className="font-mono text-xs"
              placeholder="CREATE TABLE …"
              value={text}
              onChange={({ target: input }) => setText(input.value)}
            />
          )}
        </Field>
        <p role="alert" className="mt-3 text-[13px] text-danger empty:hidden">
          {error && t(`errors.${error}`)}
        </p>
        <DialogActions>
          <Button type="submit" disabled={text.trim() === ""}>
            {t("continue")}
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  );
}

interface ImportReviewProps extends Omit<Required<ImportDialogProps>, "takenNames"> {
  content: ReadableContent;
  name: string | null;
  takenNames: readonly string[];
  onBack: () => void;
}

function ImportReview({
  target,
  content,
  name,
  defaultDialect,
  takenNames,
  onBack,
  onClose,
  onImport,
}: ImportReviewProps) {
  const t = useTranslations("import");
  const [dialect, setDialect] = useState(
    content.kind === "project" ? content.project.dialect : (content.dialect ?? defaultDialect),
  );
  const { document, reports } = useMemo((): { document: SchemaDocument; reports: ImportReport[] } => {
    const result =
      content.kind === "sql"
        ? parseSql(content.sql, dialect)
        : { document: withNewIds(content.project.document), reports: [] };
    return { ...result, document: withFreeNames(result.document, takenNames) };
  }, [content, dialect, takenNames]);
  const problemCount = useMemo(() => validateSchema(document).length, [document]);
  const isEmpty = document.tables.length === 0;

  function confirm() {
    onImport({
      name: content.kind === "project" ? content.project.name : name,
      dialect,
      document,
      hasLayout: content.kind === "project",
    });
    onClose();
  }

  return (
    <Dialog
      open
      wide
      onClose={onClose}
      title={t("reviewTitle")}
      description={t(target === "project" ? "projectHint" : "designHint")}
    >
      <div className="grid gap-4 text-[13px] leading-relaxed">
        {content.kind === "sql" && (
          <Field
            label={t("dialect")}
            hint={content.dialect === null ? t("dialectUnclear") : t("dialectGuessed")}
          >
            {(id) => (
              <Select
                id={id}
                value={dialect}
                onChange={({ target: input }) => setDialect(input.value as Dialect)}
                className="w-auto justify-self-start"
              >
                {DIALECTS.map((option) => (
                  <option key={option} value={option}>
                    {DIALECT_NAMES[option]}
                  </option>
                ))}
              </Select>
            )}
          </Field>
        )}
        {isEmpty ? <p role="alert">{t("noTables")}</p> : <DesignTables design={document} />}
        {problemCount > 0 && <p>{t("problems", { count: problemCount })}</p>}
        {reports.length > 0 ? (
          <section className="rounded-lg border bg-card p-3">
            <h3 className="mb-2 font-semibold">{t("notImported")}</h3>
            <ReportList reports={reports} />
          </section>
        ) : (
          !isEmpty && <p className="text-muted-foreground">{t("complete")}</p>
        )}
      </div>
      <DialogActions>
        <Button variant="outline" onClick={onBack}>
          {t("back")}
        </Button>
        <Button disabled={isEmpty} onClick={confirm}>
          {t(target === "project" ? "createProject" : "addToDesign")}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
