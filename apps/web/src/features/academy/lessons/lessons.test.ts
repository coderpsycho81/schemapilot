import { createProject, removeTables, updateTable, validateSchema } from "@schemapilot/schema-core";
import { generateSql } from "@schemapilot/sql-engine";
import { createTranslator } from "use-intl/core";
import { describe, expect, it } from "vitest";
import { createEditorStore } from "@/features/editor/editor-store";
import en from "@messages/en.json";
import tr from "@messages/tr.json";
import { solveTask } from "../solve-task";
import { LESSONS } from ".";
import { PLACEHOLDER_NAMES, type Lesson } from "./lesson";

function open(lesson: Lesson) {
  const start = lesson.createStart();
  const store = createEditorStore({ ...createProject("Practice"), document: start });
  const tasks = lesson.steps.filter((step) => step.kind === "task");
  const isDone = (task: (typeof tasks)[number]) => task.isDone({ state: store.getState(), start });
  return { store, start, tasks, isDone };
}

describe.each(LESSONS.map((lesson) => [lesson.id, lesson] as const))("lesson %s", (_, lesson) => {
  it("has tasks that are open until they are solved in order", () => {
    const { store, tasks, isDone } = open(lesson);
    expect(tasks.length).toBeGreaterThan(0);
    for (const task of tasks) {
      expect(isDone(task), `${task.id} before`).toBe(false);
      task.solve(store);
      expect(isDone(task), `${task.id} after`).toBe(true);
    }
    expect(validateSchema(store.getState().document)).toEqual([]);
    expect(generateSql(store.getState().document, store.getState().dialect).status).toBe("ready");
  });

  it("can solve any task directly, even after the design was emptied", () => {
    for (const { id } of open(lesson).tasks) {
      const { store, start, tasks, isDone } = open(lesson);
      const task = tasks.find((candidate) => candidate.id === id);
      if (!task) throw new Error(`${id} is missing`);
      store.getState().edit((document) =>
        removeTables(
          document,
          document.tables.map((table) => table.id),
        ),
      );
      solveTask(store, lesson, task, start);
      expect(isDone(task), id).toBe(true);
    }
  });

  it("can tell its steps apart when it saves the position", () => {
    const ids = lesson.steps.map((step) => step.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("points to a table that exists when it opens one", () => {
    const { start } = open(lesson);
    if (lesson.openTableId) expect(start.tables.map((table) => table.id)).toContain(lesson.openTableId);
  });
});

it("knows the names that new tables and columns get in every language", () => {
  const names = [en, tr].flatMap(({ editor }) => [editor.newTableName, editor.newColumnName]);
  expect([...PLACEHOLDER_NAMES].sort()).toEqual(names.sort());
});

it("does not accept a table that still has its first name", () => {
  const lesson = LESSONS.find(({ id }) => id === "first-table");
  if (!lesson) throw new Error("The lesson is missing");
  const { store, tasks, isDone } = open(lesson);
  const [createTable, nameTable] = tasks;
  if (!createTable || !nameTable) throw new Error("The tasks are missing");
  createTable.solve(store);
  store.getState().edit((document) => updateTable(document, "books", { name: "yeni_tablo_2" }));
  expect(isDone(nameTable)).toBe(false);
  store.getState().edit((document) => updateTable(document, "books", { name: "kitaplar" }));
  expect(isDone(nameTable)).toBe(true);
});

describe.each([
  ["en", en],
  ["tr", tr],
] as const)("texts in %s", (locale, messages) => {
  it("render without errors", () => {
    const errors: unknown[] = [];
    const t = createTranslator({
      locale,
      messages,
      namespace: "academy",
      onError: (error) => errors.push(error),
    });
    const code = { c: (chunks: string) => `[${chunks}]` };
    for (const step of LESSONS.flatMap((lesson) => lesson.steps)) {
      if (step.kind === "reading") t.markup(`readings.${step.id}.body`, code);
      if (step.kind === "question") t(`questions.${step.id}.explanation`);
      if (step.kind !== "task") continue;
      for (const part of ["body", "hint", "done"] as const) {
        expect(t.markup(`tasks.${step.id}.${part}`, code)).not.toMatch(/[<>]c?>/);
      }
    }
    expect(errors).toEqual([]);
  });
});
