import { addTable, createId } from "@schemapilot/schema-core";
import { useCallback } from "react";
import { useTranslations } from "use-intl";
import { findFreePosition } from "./canvas/geometry";
import { useEditorStore } from "./editor-context";
import { addTableFromTemplate, type TableTemplateName } from "./table-templates";

/** Adds an empty table or a template in a free spot, selects it and brings it into view. */
export function useAddTable(): (template?: TableTemplateName) => void {
  const t = useTranslations("editor");
  const store = useEditorStore();

  return useCallback(
    (template) => {
      const id = createId();
      const { edit, select, revealTable } = store.getState();
      edit((document) => {
        const position = findFreePosition(document);
        return template
          ? addTableFromTemplate(document, template, { id, position })
          : addTable(document, { id, name: t("newTableName"), position });
      });
      select({ kind: "tables", tableIds: [id] });
      revealTable(id);
    },
    [store, t],
  );
}
