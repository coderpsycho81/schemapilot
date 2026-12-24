import { ProjectConflictError, type ProjectRepository } from "@/features/projects/project-repository";
import { toProject, type EditorState, type EditorStore } from "./editor-store";

const SAVE_DELAY_MS = 400;

function isSameContent(a: EditorState, b: EditorState): boolean {
  return a.document === b.document && a.projectName === b.projectName && a.dialect === b.dialect;
}

export interface Autosave {
  /** Writes pending changes now instead of waiting for a pause in editing. */
  flush: () => Promise<void>;
  /** Flushes and stops watching the store. */
  dispose: () => void;
}

export function startAutosave(
  store: EditorStore,
  repository: ProjectRepository,
  loadedRevision: number,
): Autosave {
  let revision = loadedRevision;
  let saved = store.getState();
  let timer: ReturnType<typeof setTimeout> | undefined;
  let activeSave: Promise<void> | null = null;

  async function save(): Promise<void> {
    while (!isSameContent(store.getState(), saved) && store.getState().saveStatus !== "conflict") {
      const state = store.getState();
      try {
        revision = await repository.save(toProject(state), revision);
        saved = state;
      } catch (error) {
        store.getState().setSaveStatus(error instanceof ProjectConflictError ? "conflict" : "failed");
        if (!(error instanceof ProjectConflictError)) console.error("Saving the project failed", error);
        return;
      }
    }
    if (store.getState().saveStatus === "saving") store.getState().setSaveStatus("saved");
  }

  function flush(): Promise<void> {
    clearTimeout(timer);
    activeSave ??= save().finally(() => (activeSave = null));
    return activeSave;
  }

  const unsubscribe = store.subscribe((state, previous) => {
    if (isSameContent(state, previous) || state.saveStatus === "conflict") return;
    clearTimeout(timer);
    timer = setTimeout(() => void flush(), SAVE_DELAY_MS);
    if (state.saveStatus !== "saving") state.setSaveStatus("saving");
  });

  return {
    flush,
    dispose: () => {
      unsubscribe();
      void flush();
    },
  };
}
