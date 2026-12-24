"use client";

import { moveTables } from "@schemapilot/schema-core";
import { useReactFlow, useViewport } from "@xyflow/react";
import { Maximize, Network, ZoomIn, ZoomOut } from "lucide-react";
import { useFormatter, useTranslations } from "use-intl";
import { IconButton } from "@/components/icon-button";
import { useEditorStore } from "../editor-context";
import { autoLayout } from "./auto-layout";
import { FIT_VIEW_OPTIONS } from "./view-options";

export function CanvasControls() {
  const t = useTranslations("editor.canvas");
  const format = useFormatter();
  const store = useEditorStore();
  const { zoomIn, zoomOut, fitView } = useReactFlow();
  const { zoom } = useViewport();

  function arrange() {
    store.getState().edit((document) => moveTables(document, autoLayout(document)));
    requestAnimationFrame(() => void fitView(FIT_VIEW_OPTIONS));
  }

  return (
    <div
      role="group"
      aria-label={t("controls")}
      className="absolute bottom-3 left-3 z-10 flex items-center rounded-lg border bg-card p-0.5 shadow-sm"
    >
      <IconButton label={t("zoomOut")} onClick={() => void zoomOut()}>
        <ZoomOut aria-hidden />
      </IconButton>
      <span className="w-11 text-center text-xs text-muted-foreground tabular-nums">
        {format.number(zoom, { style: "percent", maximumFractionDigits: 0 })}
      </span>
      <IconButton label={t("zoomIn")} onClick={() => void zoomIn()}>
        <ZoomIn aria-hidden />
      </IconButton>
      <IconButton label={t("fit")} onClick={() => void fitView(FIT_VIEW_OPTIONS)}>
        <Maximize aria-hidden />
      </IconButton>
      <IconButton label={t("arrange")} onClick={arrange}>
        <Network aria-hidden />
      </IconButton>
    </div>
  );
}
