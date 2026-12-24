"use client";

import { useTranslations } from "use-intl";
import { Button } from "@/components/ui/button";
import { EDITOR_MODES, editorMode, useEditorMode } from "./editor-mode";

export function ModeSelector() {
  const t = useTranslations("mode");
  const { mode } = useEditorMode();

  return (
    <div role="group" aria-label={t("label")} className="flex rounded-lg border p-0.5">
      {EDITOR_MODES.map((option) => (
        <Button
          key={option}
          variant="ghost"
          aria-pressed={mode === option}
          title={t(`${option}.description`)}
          onClick={() => editorMode.set(option)}
          className="h-6.5 px-2 text-xs aria-pressed:bg-accent aria-pressed:text-accent-foreground pointer-coarse:h-10"
        >
          {t(`${option}.name`)}
        </Button>
      ))}
    </div>
  );
}

/** Tells people that settings are hidden, right where they would look for them. */
export function ModeNote() {
  const t = useTranslations("mode");
  const { mode, isLesson } = useEditorMode();
  if (isLesson) return null;

  return (
    <div className="mt-auto border-t px-3 py-3 text-xs text-muted-foreground">
      <p>{t(`${mode}.description`)}</p>
      <Button
        variant="ghost"
        className="-ml-2.5 text-primary"
        onClick={() => editorMode.set(mode === "beginner" ? "advanced" : "beginner")}
      >
        {t(`${mode}.change`)}
      </Button>
    </div>
  );
}
