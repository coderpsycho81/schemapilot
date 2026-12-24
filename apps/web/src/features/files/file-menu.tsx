"use client";

import { Braces, Code, Download, FileImage, FileText, FileUp, LoaderCircle, Shapes } from "lucide-react";
import dynamic from "next/dynamic";
import { useState } from "react";
import { useTranslations } from "use-intl";
import { Button } from "@/components/ui/button";
import { Dialog, DialogActions } from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useEditor, useEditorStore } from "@/features/editor/editor-context";
import { toProject } from "@/features/editor/editor-store";
import { useAddDesign } from "@/features/editor/use-add-design";
import { DIALECT_NAMES } from "@/features/sql/dialect-names";
import type { DiagramFormat } from "./export-diagram";
import { downloadProject, downloadSql } from "./download";
import { useGeneratedSql } from "@/features/sql/use-generated-sql";

const DIAGRAM_ICONS = { png: FileImage, svg: Shapes, pdf: FileText } as const;
const DIAGRAM_FORMATS = ["png", "svg", "pdf"] as const satisfies readonly DiagramFormat[];

const ImportDialog = dynamic(() => import("@/features/import/import-dialog"), { ssr: false });

/** Import and export of the open project. */
export function FileMenu() {
  const t = useTranslations("editor.export");
  const common = useTranslations("common");
  const store = useEditorStore();
  const [isImporting, setIsImporting] = useState(false);
  const [diagramStatus, setDiagramStatus] = useState<"idle" | "working" | "failed">("idle");

  async function saveDiagram(format: DiagramFormat) {
    const { document, projectName } = store.getState();
    setDiagramStatus("working");
    try {
      const { exportDiagram } = await import("./export-diagram");
      await exportDiagram(document, projectName, format);
      setDiagramStatus("idle");
    } catch (error) {
      console.error("Exporting the diagram failed", error);
      setDiagramStatus("failed");
    }
  }

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" size="icon" aria-label={t("label")} title={t("label")}>
            {diagramStatus === "working" ? (
              <LoaderCircle aria-hidden className="animate-spin motion-reduce:animate-none" />
            ) : (
              <Download aria-hidden />
            )}
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem onSelect={() => setIsImporting(true)}>
            <FileUp aria-hidden />
            {t("import")}
          </DropdownMenuItem>
          <ExportItems onSaveDiagram={(format) => void saveDiagram(format)} />
        </DropdownMenuContent>
      </DropdownMenu>
      <p role="status" className="sr-only">
        {diagramStatus === "working" && t("working")}
      </p>
      {diagramStatus === "failed" && (
        <Dialog
          open
          onClose={() => setDiagramStatus("idle")}
          title={t("failedTitle")}
          description={t("failedDescription")}
        >
          <DialogActions>
            <Button onClick={() => setDiagramStatus("idle")}>{common("close")}</Button>
          </DialogActions>
        </Dialog>
      )}
      {isImporting && <ImportIntoDesign onClose={() => setIsImporting(false)} />}
    </>
  );
}

/** Rendered only while the menu is open, so SQL is not generated twice during editing. */
function ExportItems({ onSaveDiagram }: { onSaveDiagram: (format: DiagramFormat) => void }) {
  const t = useTranslations("editor.export");
  const store = useEditorStore();
  const dialect = useEditor((state) => state.dialect);
  const projectName = useEditor((state) => state.projectName);
  const generated = useGeneratedSql();
  const isEmpty = useEditor((state) => state.document.tables.length === 0);

  return (
    <>
      {generated.status === "ready" ? (
        <DropdownMenuItem
          disabled={generated.sql === ""}
          onSelect={() => downloadSql(generated.sql, projectName, dialect)}
        >
          <Code aria-hidden />
          {t("sql", { dialect: DIALECT_NAMES[dialect] })}
        </DropdownMenuItem>
      ) : (
        <DropdownMenuItem disabled>
          <Code aria-hidden />
          {t("blocked")}
        </DropdownMenuItem>
      )}
      {DIAGRAM_FORMATS.map((format) => {
        const Icon = DIAGRAM_ICONS[format];
        return (
          <DropdownMenuItem key={format} disabled={isEmpty} onSelect={() => onSaveDiagram(format)}>
            <Icon aria-hidden />
            {t(format)}
          </DropdownMenuItem>
        );
      })}
      <DropdownMenuItem onSelect={() => downloadProject(toProject(store.getState()))}>
        <Braces aria-hidden />
        {t("json")}
      </DropdownMenuItem>
    </>
  );
}

function ImportIntoDesign({ onClose }: { onClose: () => void }) {
  const store = useEditorStore();
  const addDesign = useAddDesign();
  const [{ dialect, document }] = useState(() => store.getState());
  const [takenNames] = useState(() => document.tables.map((table) => table.name));

  return (
    <ImportDialog
      target="design"
      defaultDialect={dialect}
      takenNames={takenNames}
      onClose={onClose}
      onImport={(result) => addDesign(result.document)}
    />
  );
}
