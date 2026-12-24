"use client";

import { FolderOpen, Redo2, Undo2 } from "lucide-react";
import Link from "next/link";
import { useState, type ReactNode } from "react";
import { useTranslations } from "use-intl";
import { IconButton } from "@/components/icon-button";
import { LogoMark } from "@/components/logo";
import { SkipLink } from "@/components/skip-link";
import { Button } from "@/components/ui/button";
import { LanguageSelector } from "@/features/preferences/language-selector";
import { ThemeToggle } from "@/features/preferences/theme-toggle";
import { FileMenu } from "@/features/files/file-menu";
import { useEditor } from "./editor-context";
import { ModeSelector } from "./mode-selector";

interface EditorHeaderProps {
  compact?: boolean;
  /** Replaces the project controls while practicing. */
  lesson?: ReactNode;
  children?: ReactNode;
}

export function EditorHeader({ compact = false, lesson, children }: EditorHeaderProps) {
  const t = useTranslations("editor");
  const common = useTranslations("common");
  const undo = useEditor((state) => state.undo);
  const redo = useEditor((state) => state.redo);
  const canUndo = useEditor((state) => state.past.length > 0);
  const canRedo = useEditor((state) => state.future.length > 0);

  return (
    <header className="flex h-12 shrink-0 items-center gap-1 border-b bg-card px-2 pointer-coarse:h-14">
      <SkipLink />
      {!compact && (
        <Link href="/" aria-label={common("homeLink")} className="rounded-md p-1.5">
          <LogoMark className="size-5" />
        </Link>
      )}
      {lesson ?? (
        <>
          <Button variant="ghost" size="icon" asChild>
            <Link href="/projects" aria-label={t("allProjects")} title={t("allProjects")}>
              <FolderOpen aria-hidden />
            </Link>
          </Button>
          <ProjectName />
          {!compact && <SaveStatusText />}
        </>
      )}
      <div className="ml-auto flex shrink-0 items-center gap-1">
        <IconButton label={t("undo")} aria-keyshortcuts="Control+Z" disabled={!canUndo} onClick={undo}>
          <Undo2 aria-hidden />
        </IconButton>
        <IconButton label={t("redo")} aria-keyshortcuts="Control+Shift+Z" disabled={!canRedo} onClick={redo}>
          <Redo2 aria-hidden />
        </IconButton>
        {children}
        {!lesson && !compact && <ModeSelector />}
        {!lesson && <FileMenu />}
        <LanguageSelector compact={compact} />
        <ThemeToggle />
      </div>
    </header>
  );
}

/** A project always keeps a name: clearing the field restores the last one. */
function ProjectName() {
  const t = useTranslations("editor");
  const name = useEditor((state) => state.projectName);
  const renameProject = useEditor((state) => state.renameProject);
  const [draft, setDraft] = useState<string | null>(null);

  return (
    <>
      <h1 className="sr-only">{name}</h1>
      <input
        aria-label={t("projectName")}
        autoComplete="off"
        spellCheck={false}
        value={draft ?? name}
        onChange={({ target }) => {
          setDraft(target.value);
          if (target.value.trim()) renameProject(target.value.trim());
        }}
        onBlur={() => setDraft(null)}
        onKeyDown={(event) => event.key === "Enter" && event.currentTarget.blur()}
        className="field-sizing-content h-8 max-w-64 min-w-16 truncate rounded-md border border-transparent bg-transparent px-2 text-sm font-medium transition-colors hover:border-border focus-visible:-outline-offset-1 pointer-coarse:h-11 pointer-coarse:text-base"
      />
    </>
  );
}

function SaveStatusText() {
  const t = useTranslations("editor.save");
  const status = useEditor((state) => state.saveStatus);

  return (
    <p role="status" className="shrink-0 px-1 text-xs text-muted-foreground">
      {(status === "saved" || status === "saving") && t(status)}
    </p>
  );
}
