import type { SchemaDocument } from "@schemapilot/schema-core";
import type { EditorStore } from "@/features/editor/editor-store";
import type { Lesson, Task } from "./lessons/lesson";

function trySolving(store: EditorStore, task: Task, start: SchemaDocument): boolean {
  try {
    task.solve(store);
  } catch (error) {
    console.info(`The practice design is rebuilt to solve ${task.id}`, error);
    return false;
  }
  return task.isDone({ state: store.getState(), start });
}

/**
 * Completes a task. If the learner's changes stand in the way, the practice design is rebuilt from the start
 * of the lesson. Undo brings the previous design back.
 */
export function solveTask(store: EditorStore, lesson: Lesson, task: Task, start: SchemaDocument): void {
  if (trySolving(store, task, start)) return;
  store.getState().edit(() => start);
  const tasks = lesson.steps.filter((step) => step.kind === "task");
  tasks.slice(0, tasks.indexOf(task) + 1).forEach((step) => step.solve(store));
}
