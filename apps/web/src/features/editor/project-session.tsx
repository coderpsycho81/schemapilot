"use client";

import { ReactFlowProvider } from "@xyflow/react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useTranslations } from "use-intl";
import { Button } from "@/components/ui/button";
import { browserProjectRepository } from "@/features/projects/browser-project-repository";
import type { StoredProject } from "@/features/projects/project-repository";
import { Workspace } from "@/features/workspace/workspace";
import { startAutosave } from "./autosave";
import { EditorContext, useEditor, useEditorStore } from "./editor-context";
import { createEditorStore, toProject } from "./editor-store";
import { RelationshipDialog } from "./relationship-dialog";
import { useShortcuts } from "./use-shortcuts";

/** Holds the editing state of one loaded project. Remount it to load another copy. */
export function ProjectSession({ stored, onReload }: { stored: StoredProject; onReload: () => void }) {
  const [store] = useState(() => createEditorStore(stored.project));

  useEffect(() => {
    const autosave = startAutosave(store, browserProjectRepository, stored.revision);
    const flushWhenHidden = () => {
      if (document.visibilityState === "hidden") void autosave.flush();
    };
    document.addEventListener("visibilitychange", flushWhenHidden);
    return () => {
      document.removeEventListener("visibilitychange", flushWhenHidden);
      autosave.dispose();
    };
  }, [store, stored.revision]);

  return (
    <EditorContext value={store}>
      <ReactFlowProvider>
        <Editor onReload={onReload} />
      </ReactFlowProvider>
    </EditorContext>
  );
}

function Editor({ onReload }: { onReload: () => void }) {
  const t = useTranslations("editor");
  const projectName = useEditor((state) => state.projectName);
  const saveStatus = useEditor((state) => state.saveStatus);
  useShortcuts();

  return (
    <div className="flex h-dvh flex-col overflow-hidden">
      <title>{t("title", { name: projectName })}</title>
      {saveStatus === "conflict" && <ConflictNotice onReload={onReload} />}
      {saveStatus === "failed" && (
        <p role="alert" className="border-b border-danger/50 bg-danger/10 px-3 py-2 text-[13px]">
          {t("saveFailed")}
        </p>
      )}
      <Workspace />
      <RelationshipDialog />
    </div>
  );
}

function ConflictNotice({ onReload }: { onReload: () => void }) {
  const t = useTranslations("editor.conflict");
  const projects = useTranslations("projects");
  const store = useEditorStore();
  const router = useRouter();

  async function saveCopy() {
    const project = toProject(store.getState());
    const copy = { ...project, id: crypto.randomUUID(), name: projects("copyName", { name: project.name }) };
    try {
      await browserProjectRepository.save(copy, null);
      router.push(`/editor/${copy.id}`);
    } catch (error) {
      console.error("Saving a copy failed", error);
    }
  }

  return (
    <div
      role="alert"
      className="flex flex-wrap items-center gap-2 border-b border-danger/50 bg-danger/10 px-3 py-2"
    >
      <p className="mr-auto text-[13px]">{t("message")}</p>
      <Button variant="outline" onClick={onReload}>
        {t("reload")}
      </Button>
      <Button onClick={() => void saveCopy()}>{t("copy")}</Button>
    </div>
  );
}
