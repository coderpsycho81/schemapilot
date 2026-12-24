import { documentSchema, type SchemaDocument } from "@schemapilot/schema-core";
import { createStoredValue, type StoredValue } from "@/lib/stored-value";
import { LESSONS } from "./lessons";
import type { LessonId } from "./lessons/lesson";

interface LessonInProgress {
  stepId: string;
  document: SchemaDocument;
}

export interface AcademyProgress {
  completed: readonly LessonId[];
  inProgress: Partial<Record<LessonId, LessonInProgress>>;
}

const NO_PROGRESS: AcademyProgress = { completed: [], inProgress: {} };

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

/** Keeps whatever is still valid, so a changed lesson does not reset the others. */
export function parseProgress(value: unknown): AcademyProgress | null {
  if (!isRecord(value) || !Array.isArray(value.completed) || !isRecord(value.inProgress)) return null;
  const saved = value.inProgress;
  const completed: unknown[] = value.completed;
  const inProgress = LESSONS.flatMap(({ id, steps }) => {
    const entry = saved[id];
    if (!isRecord(entry)) return [];
    const document = documentSchema.safeParse(entry.document);
    const step = steps.find((candidate) => candidate.id === entry.stepId);
    return document.success && step ? [[id, { stepId: step.id, document: document.data }] as const] : [];
  });
  return {
    completed: LESSONS.map(({ id }) => id).filter((id) => completed.includes(id)),
    inProgress: Object.fromEntries(inProgress),
  };
}

/** Kept in this browser. An account can later provide the same `StoredValue`. */
export const academyProgress: StoredValue<AcademyProgress> = createStoredValue(
  "schemapilot.academy",
  NO_PROGRESS,
  parseProgress,
);

export function saveStep(lessonId: LessonId, position: LessonInProgress): void {
  const progress = academyProgress.get();
  academyProgress.set({ ...progress, inProgress: { ...progress.inProgress, [lessonId]: position } });
}

export function forgetPosition(lessonId: LessonId): void {
  const { completed, inProgress } = academyProgress.get();
  const { [lessonId]: position, ...others } = inProgress;
  if (position) academyProgress.set({ completed, inProgress: others });
}

export function completeLesson(lessonId: LessonId): void {
  const { completed, inProgress } = academyProgress.get();
  if (!completed.includes(lessonId)) {
    academyProgress.set({ completed: [...completed, lessonId], inProgress });
  }
}

/** The first lesson that is not finished, or null when all of them are. */
export function nextLessonId({ completed }: AcademyProgress): LessonId | null {
  return LESSONS.find(({ id }) => !completed.includes(id))?.id ?? null;
}
