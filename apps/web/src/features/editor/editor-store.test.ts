import { addTable, createProject, updateTable } from "@schemapilot/schema-core";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  ProjectConflictError,
  type ProjectRepository,
  type StoredProject,
} from "@/features/projects/project-repository";
import { startAutosave } from "./autosave";
import { createEditorStore, type EditorStore } from "./editor-store";

const position = { x: 0, y: 0 };

function addUsers(store: EditorStore, id = "users") {
  store.getState().edit((document) => addTable(document, { id, name: id, position }));
}

function rename(store: EditorStore, name: string, group?: string) {
  store.getState().edit((document) => updateTable(document, "users", { name }), group);
}

describe("history", () => {
  it("undoes and redoes edits", () => {
    const store = createEditorStore(createProject("Blog"));
    addUsers(store);
    const edited = store.getState().document;
    store.getState().undo();
    expect(store.getState().document.tables).toEqual([]);
    store.getState().redo();
    expect(store.getState().document).toBe(edited);
  });

  it("undoes typing in one field as a single step", () => {
    const store = createEditorStore(createProject("Blog"));
    addUsers(store);
    rename(store, "a", "name");
    rename(store, "ab", "name");
    store.getState().endEditGroup();
    rename(store, "abc", "name");
    store.getState().undo();
    expect(store.getState().document.tables[0]?.name).toBe("ab");
    store.getState().undo();
    expect(store.getState().document.tables[0]?.name).toBe("users");
  });

  it("forgets undone edits after a new one, and ignores edits without effect", () => {
    const store = createEditorStore(createProject("Blog"));
    addUsers(store);
    store.getState().undo();
    addUsers(store, "posts");
    expect(store.getState().future).toEqual([]);
    store.getState().edit((document) => document);
    expect(store.getState().past).toHaveLength(1);
  });

  it("clears the selection when the selected table disappears", () => {
    const store = createEditorStore(createProject("Blog"));
    addUsers(store);
    store.getState().select({ kind: "tables", tableIds: ["users"] });
    store.getState().undo();
    expect(store.getState().selection).toEqual({ kind: "none" });
  });
});

describe("autosave", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  function setUp(save: ProjectRepository["save"]) {
    const stored: StoredProject = { project: createProject("Blog"), revision: 1 };
    const store = createEditorStore(stored.project);
    const repository: ProjectRepository = {
      list: () => Promise.resolve([]),
      load: () => Promise.resolve(stored),
      remove: () => Promise.resolve(),
      save,
    };
    return { store, autosave: startAutosave(store, repository, stored.revision) };
  }

  it("saves once after a burst of edits, then builds on the new revision", async () => {
    const save = vi.fn<ProjectRepository["save"]>((_, revision) => Promise.resolve((revision ?? 0) + 1));
    const { store } = setUp(save);
    addUsers(store);
    rename(store, "people");
    expect(store.getState().saveStatus).toBe("saving");
    await vi.runAllTimersAsync();
    expect(save).toHaveBeenCalledTimes(1);
    expect(store.getState().saveStatus).toBe("saved");

    rename(store, "members");
    await vi.runAllTimersAsync();
    expect(save.mock.calls.map(([, revision]) => revision)).toEqual([1, 2]);
  });

  it("saves changes made while another save is running", async () => {
    let finishFirst = () => {};
    const save = vi
      .fn<ProjectRepository["save"]>()
      .mockImplementationOnce(() => new Promise((resolve) => (finishFirst = () => resolve(2))))
      .mockResolvedValue(3);
    const { store, autosave } = setUp(save);
    addUsers(store);
    const saving = autosave.flush();
    rename(store, "people");
    finishFirst();
    await saving;
    expect(save.mock.lastCall?.[0].document.tables[0]?.name).toBe("people");
    expect(store.getState().saveStatus).toBe("saved");
  });

  it("stops at a conflict instead of overwriting the other copy", async () => {
    const save = vi.fn<ProjectRepository["save"]>().mockRejectedValue(new ProjectConflictError());
    const { store } = setUp(save);
    addUsers(store);
    await vi.runAllTimersAsync();
    rename(store, "people");
    await vi.runAllTimersAsync();
    expect(store.getState().saveStatus).toBe("conflict");
    expect(save).toHaveBeenCalledTimes(1);
  });

  it("retries a failed save with the next edit", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const save = vi
      .fn<ProjectRepository["save"]>()
      .mockRejectedValueOnce(new Error("disk"))
      .mockResolvedValue(2);
    const { store } = setUp(save);
    addUsers(store);
    await vi.runAllTimersAsync();
    expect(store.getState().saveStatus).toBe("failed");
    rename(store, "people");
    await vi.runAllTimersAsync();
    expect(store.getState().saveStatus).toBe("saved");
  });
});
