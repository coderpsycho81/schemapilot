"use client";

import { findTable } from "@schemapilot/schema-core";
import { ArrowLeft, Pencil } from "lucide-react";
import { Tabs } from "radix-ui";
import { useState } from "react";
import { useTranslations } from "use-intl";
import { Button } from "@/components/ui/button";
import { useEditor } from "@/features/editor/editor-context";
import { EditorHeader } from "@/features/editor/editor-header";
import { Inspector } from "@/features/editor/inspector/inspector";
import { TableList } from "@/features/editor/table-list";
import { SchemaInspector } from "@/features/inspection/schema-inspector";
import { SqlPanel, SqlToolbar } from "@/features/sql/sql-panel";
import type { LessonLayout } from "./workspace";
import { DiagramPanel, PANEL_ICONS, SidePanel, type PanelId } from "./panels";

const VIEWS = ["tables", "diagram", "check", "sql"] as const satisfies readonly PanelId[];

export function CompactWorkspace({ lesson }: { lesson?: LessonLayout | undefined }) {
  const t = useTranslations("editor");
  const [view, setView] = useState<string>("diagram");
  const [wantsDetails, setWantsDetails] = useState(false);
  const hasSelection = useEditor((state) => state.selection.kind !== "none");
  const views = VIEWS.filter((id) => !lesson || (id !== "check" && (id !== "sql" || lesson.showsSql)));
  const openDetails = () => setWantsDetails(true);

  if (wantsDetails && hasSelection) {
    return (
      <>
        <EditorHeader compact lesson={lesson?.header} />
        {lesson?.coach}
        <main id="content" aria-label={t("workspaceLabel")} className="flex min-h-0 flex-1 flex-col">
          <div className="border-b bg-card p-1">
            <Button variant="ghost" data-guide="back" onClick={() => setWantsDetails(false)}>
              <ArrowLeft aria-hidden />
              {t("back")}
            </Button>
          </div>
          <div className="min-h-0 flex-1">
            <SidePanel panel="inspector">
              <Inspector />
            </SidePanel>
          </div>
        </main>
      </>
    );
  }

  return (
    <>
      <EditorHeader compact lesson={lesson?.header} />
      {lesson?.coach}
      <Tabs.Root value={view} onValueChange={setView} asChild>
        <main id="content" aria-label={t("workspaceLabel")} className="flex min-h-0 flex-1 flex-col">
          <div className="min-h-0 flex-1">
            <Tabs.Content value="tables" className="h-full">
              <SidePanel panel="tables">
                <TableList onOpen={openDetails} />
              </SidePanel>
            </Tabs.Content>
            <Tabs.Content value="diagram" className="relative h-full">
              <DiagramPanel />
              <EditSelectionButton onClick={openDetails} />
            </Tabs.Content>
            <Tabs.Content value="check" className="h-full">
              <SidePanel panel="check">
                <SchemaInspector onOpen={openDetails} />
              </SidePanel>
            </Tabs.Content>
            <Tabs.Content value="sql" className="h-full">
              <SidePanel panel="sql" actions={<SqlToolbar canEdit={!lesson} />}>
                <SqlPanel onOpen={openDetails} />
              </SidePanel>
            </Tabs.Content>
          </div>
          <Tabs.List
            aria-label={t("viewsLabel")}
            className="grid shrink-0 auto-cols-fr grid-flow-col border-t bg-card pb-[env(safe-area-inset-bottom)]"
          >
            {views.map((id) => {
              const Icon = PANEL_ICONS[id];
              return (
                <Tabs.Trigger
                  key={id}
                  value={id}
                  data-guide={`view:${id}`}
                  className="flex h-14 cursor-pointer flex-col items-center justify-center gap-1 text-xs font-medium text-muted-foreground -outline-offset-2 transition-colors data-[state=active]:text-primary"
                >
                  <Icon aria-hidden className="size-5" />
                  {t(`panels.${id}`)}
                </Tabs.Trigger>
              );
            })}
          </Tabs.List>
        </main>
      </Tabs.Root>
    </>
  );
}

function EditSelectionButton({ onClick }: { onClick: () => void }) {
  const t = useTranslations();
  const name = useEditor(({ document, selection }) => {
    if (selection.kind === "none") return null;
    if (selection.kind === "relationship") return t("inspector.relationship.heading");
    const [tableId, ...others] = selection.tableIds;
    if (others.length > 0) return t("inspector.selectedTables", { count: selection.tableIds.length });
    return (tableId && findTable(document, tableId)?.name) ?? "";
  });
  if (name === null) return null;

  return (
    <Button
      data-guide="view:inspector"
      onClick={onClick}
      className="absolute top-3 right-3 z-10 max-w-[70%] shadow-md"
    >
      <Pencil aria-hidden />
      <span className="truncate">{t("editor.editSelection", { name })}</span>
    </Button>
  );
}
