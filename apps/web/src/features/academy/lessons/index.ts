import { databases, dataTypes, firstTable, primaryKeys, tables } from "./basics";
import { constraints, foreignKeys, project, relationships, sql } from "./connections";
import type { Lesson } from "./lesson";

/** In teaching order. Every lesson can also be opened on its own. */
export const LESSONS: readonly Lesson[] = [
  databases,
  tables,
  firstTable,
  dataTypes,
  primaryKeys,
  foreignKeys,
  relationships,
  sql,
  constraints,
  project,
];

export function findLesson(id: string): Lesson | undefined {
  return LESSONS.find((lesson) => lesson.id === id);
}
