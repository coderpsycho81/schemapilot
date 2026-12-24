"use client";

import { useState, type ReactNode, type RefObject } from "react";
import {
  Group,
  Panel,
  Separator,
  useDefaultLayout,
  usePanelRef,
  type PanelImperativeHandle,
} from "react-resizable-panels";
import { useTranslations } from "use-intl";
import { IconButton } from "@/components/icon-button";
import { EditorHeader } from "@/features/editor/editor-header";
import { Inspector } from "@/features/editor/inspector/inspector";
import { TableList } from "@/features/editor/table-list";
import { cn } from "@/lib/utils";
import { BottomPanel } from "./bottom-panel";
import type { LessonLayout } from "./workspace";
import { DiagramPanel, PANEL_ICONS, SidePanel, type PanelId } from "./panels";

type CollapsiblePanelId = Exclude<PanelId, "diagram" | "check">;

const COLLAPSIBLE_PANELS: CollapsiblePanelId[] = ["tables", "sql", "inspector"];

const PANEL_CONTENT: Record<"tables" | "inspector", ReactNode> = {
  tables: <TableList />,
  inspector: <Inspector />,
};

function toggle(panel: PanelImperativeHandle | null) {
  if (panel?.isCollapsed()) panel.expand();
  else panel?.collapse();
}

function ResizeHandle({ panel, direction }: { panel: CollapsiblePanelId; direction: "row" | "column" }) {
  const t = useTranslations("editor.resize");

  return (
    <Separator
      aria-label={t(panel)}
      className={cn(
        "bg-border transition-colors hover:bg-primary focus-visible:bg-primary data-[separator=active]:bg-primary",
        direction === "row" ? "h-px" : "w-px",
      )}
    />
  );
}

export function DesktopWorkspace({ lesson }: { lesson?: LessonLayout | undefined }) {
  const t = useTranslations("editor");
  const [collapsed, setCollapsed] = useState<Record<CollapsiblePanelId, boolean>>({
    tables: false,
    inspector: false,
    sql: false,
  });
  const refs: Record<CollapsiblePanelId, RefObject<PanelImperativeHandle | null>> = {
    tables: usePanelRef(),
    inspector: usePanelRef(),
    sql: usePanelRef(),
  };
  const hasSql = lesson?.showsSql ?? true;
  const layoutId = lesson ? "schemapilot.lesson" : "schemapilot.workspace";
  const columns = useDefaultLayout({ id: `${layoutId}.columns`, storage: localStorage });
  const rows = useDefaultLayout({ id: `${layoutId}.rows`, storage: localStorage });

  function collapsiblePanel(
    id: CollapsiblePanelId,
    size: { defaultSize: number; minSize: number },
  ): ReactNode {
    return (
      <Panel
        id={id}
        panelRef={refs[id]}
        collapsible
        groupResizeBehavior="preserve-pixel-size"
        maxSize="45%"
        onResize={({ inPixels }) => setCollapsed((current) => ({ ...current, [id]: inPixels === 0 }))}
        {...size}
      >
        {id === "sql" ? (
          <BottomPanel isCollapsed={collapsed.sql} hasCheck={!lesson} />
        ) : (
          <SidePanel panel={id} isCollapsed={collapsed[id]}>
            {PANEL_CONTENT[id]}
          </SidePanel>
        )}
      </Panel>
    );
  }

  return (
    <>
      <EditorHeader lesson={lesson?.header}>
        <div role="group" aria-label={t("toggles.label")} className="mx-1 flex gap-1 border-x px-2">
          {COLLAPSIBLE_PANELS.filter((id) => id !== "sql" || hasSql).map((id) => {
            const Icon = PANEL_ICONS[id];
            return (
              <IconButton
                key={id}
                label={t(`toggles.${id}`)}
                aria-pressed={!collapsed[id]}
                className="aria-pressed:text-foreground"
                onClick={() => toggle(refs[id].current)}
              >
                <Icon aria-hidden />
              </IconButton>
            );
          })}
        </div>
      </EditorHeader>
      <main id="content" aria-label={t("workspaceLabel")} className="flex min-h-0 flex-1">
        {lesson?.coach}
        <Group orientation="horizontal" className="min-w-0 flex-1" {...columns}>
          {collapsiblePanel("tables", { defaultSize: 240, minSize: 180 })}
          <ResizeHandle panel="tables" direction="column" />
          <Panel id="center" minSize="30%">
            <Group orientation="vertical" {...rows}>
              <Panel id="diagram" minSize="30%">
                <DiagramPanel />
              </Panel>
              {hasSql && <ResizeHandle panel="sql" direction="row" />}
              {hasSql && collapsiblePanel("sql", { defaultSize: 200, minSize: 100 })}
            </Group>
          </Panel>
          <ResizeHandle panel="inspector" direction="column" />
          {collapsiblePanel("inspector", { defaultSize: 320, minSize: 280 })}
        </Group>
      </main>
    </>
  );
}
