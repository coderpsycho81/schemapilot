"use client";

import { ClipboardCheck, Code, SlidersHorizontal, Table2, Workflow, type LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { useTranslations } from "use-intl";
import { SchemaCanvas } from "@/features/editor/canvas/schema-canvas";

export type PanelId = "tables" | "diagram" | "inspector" | "sql" | "check";

export const PANEL_ICONS: Record<PanelId, LucideIcon> = {
  tables: Table2,
  diagram: Workflow,
  inspector: SlidersHorizontal,
  sql: Code,
  check: ClipboardCheck,
};

interface SidePanelProps {
  panel: Exclude<PanelId, "diagram">;
  isCollapsed?: boolean;
  actions?: ReactNode;
  children: ReactNode;
}

export function SidePanel({ panel, isCollapsed = false, actions, children }: SidePanelProps) {
  const t = useTranslations("editor.panels");
  const headingId = `panel-heading-${panel}`;

  return (
    <section aria-labelledby={headingId} inert={isCollapsed} className="flex h-full flex-col bg-card">
      <div className="flex min-h-10 shrink-0 items-center gap-3 px-3 py-1">
        <h2 id={headingId} className="text-[13px] font-semibold">
          {t(panel)}
        </h2>
        {actions}
      </div>
      <div className="flex min-h-0 flex-1 flex-col overflow-auto">{children}</div>
    </section>
  );
}

export function DiagramPanel() {
  const t = useTranslations("editor.panels");

  return (
    <section aria-label={t("diagram")} className="h-full">
      <SchemaCanvas />
    </section>
  );
}
