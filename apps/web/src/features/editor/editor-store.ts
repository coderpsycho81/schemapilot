import {
  findTable,
  validateSchema,
  type Dialect,
  type Project,
  type SchemaDocument,
  type SchemaIssue,
} from "@schemapilot/schema-core";
import { createStore, type StoreApi } from "zustand/vanilla";

const HISTORY_LIMIT = 100;

export type Selection =
  | { kind: "none" }
  | { kind: "tables"; tableIds: string[] }
  | { kind: "relationship"; tableId: string; foreignKeyId: string };

type SaveStatus = "saved" | "saving" | "failed" | "conflict";

/** The tables preselected in the relationship dialog while it is open. */
export interface RelationshipDraft {
  parentTableId: string | null;
  childTableId: string | null;
}

interface EditorData {
  project: Omit<Project, "document" | "name" | "dialect">;
  projectName: string;
  dialect: Dialect;
  document: SchemaDocument;
  issues: SchemaIssue[];
  past: SchemaDocument[];
  future: SchemaDocument[];
  /** Consecutive edits that share a key, such as typing in one field, undo together. */
  editGroup: string | null;
  selection: Selection;
  hoveredRelationshipId: string | null;
  relationshipDraft: RelationshipDraft | null;
  /** A new object each time the canvas should scroll to a table. */
  revealRequest: { tableId: string } | null;
  saveStatus: SaveStatus;
}

interface EditorActions {
  edit: (change: (document: SchemaDocument) => SchemaDocument, group?: string) => void;
  endEditGroup: () => void;
  undo: () => void;
  redo: () => void;
  select: (selection: Selection) => void;
  revealTable: (tableId: string) => void;
  hoverRelationship: (foreignKeyId: string | null) => void;
  openRelationshipDialog: (draft: RelationshipDraft) => void;
  closeRelationshipDialog: () => void;
  renameProject: (name: string) => void;
  setDialect: (dialect: Dialect) => void;
  setSaveStatus: (status: SaveStatus) => void;
}

export type EditorState = EditorData & EditorActions;
export type EditorStore = StoreApi<EditorState>;

export const NO_SELECTION: Selection = { kind: "none" };

function pruneSelection(selection: Selection, document: SchemaDocument): Selection {
  if (selection.kind === "tables") {
    const tableIds = selection.tableIds.filter((id) => findTable(document, id));
    if (tableIds.length === selection.tableIds.length) return selection;
    return tableIds.length > 0 ? { kind: "tables", tableIds } : NO_SELECTION;
  }
  if (selection.kind === "relationship") {
    const table = findTable(document, selection.tableId);
    const exists = table?.foreignKeys.some((key) => key.id === selection.foreignKeyId);
    return exists ? selection : NO_SELECTION;
  }
  return selection;
}

function showDocument(state: EditorData, document: SchemaDocument) {
  return {
    document,
    issues: document.tables === state.document.tables ? state.issues : validateSchema(document),
    selection: pruneSelection(state.selection, document),
    hoveredRelationshipId: null,
  };
}

export function createEditorStore({ document, name, dialect, ...project }: Project): EditorStore {
  return createStore<EditorState>()((set) => ({
    project,
    projectName: name,
    dialect,
    document,
    issues: validateSchema(document),
    past: [],
    future: [],
    editGroup: null,
    selection: NO_SELECTION,
    hoveredRelationshipId: null,
    relationshipDraft: null,
    revealRequest: null,
    saveStatus: "saved",

    edit: (change, group) =>
      set((state) => {
        const next = change(state.document);
        if (next === state.document) return state;
        const continuesGroup = group !== undefined && group === state.editGroup;
        return {
          ...showDocument(state, next),
          past: continuesGroup ? state.past : [...state.past, state.document].slice(-HISTORY_LIMIT),
          future: [],
          editGroup: group ?? null,
        };
      }),
    endEditGroup: () => set({ editGroup: null }),
    undo: () =>
      set((state) => {
        const previous = state.past.at(-1);
        if (!previous) return state;
        return {
          ...showDocument(state, previous),
          past: state.past.slice(0, -1),
          future: [state.document, ...state.future],
          editGroup: null,
        };
      }),
    redo: () =>
      set((state) => {
        const [next, ...future] = state.future;
        if (!next) return state;
        return {
          ...showDocument(state, next),
          past: [...state.past, state.document],
          future,
          editGroup: null,
        };
      }),
    select: (selection) => set({ selection }),
    revealTable: (tableId) => set({ revealRequest: { tableId } }),
    hoverRelationship: (foreignKeyId) => set({ hoveredRelationshipId: foreignKeyId }),
    openRelationshipDialog: (relationshipDraft) => set({ relationshipDraft }),
    closeRelationshipDialog: () => set({ relationshipDraft: null }),
    renameProject: (projectName) => set({ projectName }),
    setDialect: (dialect) => set({ dialect }),
    setSaveStatus: (saveStatus) => set({ saveStatus }),
  }));
}

export function toProject({ project, projectName, dialect, document }: EditorState): Project {
  return { ...project, name: projectName, dialect, updatedAt: new Date().toISOString(), document };
}
