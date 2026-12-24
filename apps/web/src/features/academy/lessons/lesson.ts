import type { SchemaDocument } from "@schemapilot/schema-core";
import type { AdvancedFeature } from "@/features/editor/editor-mode";
import type { EditorState, EditorStore } from "@/features/editor/editor-store";
import type { Messages } from "@/i18n/messages";

type Academy = Messages["academy"];
export type LessonId = keyof Academy["lessons"];
type ReadingId = keyof Academy["readings"];
export type TaskId = keyof Academy["tasks"];
type QuestionId = keyof Academy["questions"];
type GoalId = keyof Academy["goals"];

export type VisualId =
  "anatomy" | "cardinality" | "index" | "linkedRows" | "oneList" | "sameName" | "sqlLines" | "types";

export const ANSWERS = ["a", "b", "c"] as const;
export type Answer = (typeof ANSWERS)[number];

/** The names that new tables and columns get in each language, before anyone renames them. */
export const PLACEHOLDER_NAMES = ["new_table", "new_column", "yeni_tablo", "yeni_sutun"] as const;

export interface TaskContext {
  state: EditorState;
  /** The design as it was when the lesson began. */
  start: SchemaDocument;
}

export interface Reading {
  kind: "reading";
  id: ReadingId;
  visual?: VisualId;
  guides?: readonly string[];
}

export interface Task {
  kind: "task";
  id: TaskId;
  /** Controls to point out, by their `data-guide` attribute. The first one on screen is highlighted. */
  guides: readonly string[];
  isDone: (context: TaskContext) => boolean;
  /** Completes the task on request. Throws if the design has changed in a way that makes this impossible. */
  solve: (store: EditorStore) => void;
  /** Parts that are checked off one by one. All of them must be done. */
  goals?: readonly { id: GoalId; isDone: (context: TaskContext) => boolean }[];
}

export interface Question {
  kind: "question";
  id: QuestionId;
  answer: Answer;
}

export type Step = Reading | Task | Question;

export interface Lesson {
  id: LessonId;
  createStart: () => SchemaDocument;
  /** The table that is open when the lesson begins. */
  openTableId?: string;
  showsSql?: boolean;
  /** Settings the lesson needs beyond those in beginner mode. */
  features?: readonly AdvancedFeature[];
  /** The result is the learner's own design, which can become a project. */
  isProject?: boolean;
  steps: readonly Step[];
}
