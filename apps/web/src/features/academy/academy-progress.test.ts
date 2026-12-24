import { EMPTY_DOCUMENT } from "@schemapilot/schema-core";
import { beforeEach, describe, expect, it } from "vitest";
import {
  academyProgress,
  completeLesson,
  forgetPosition,
  nextLessonId,
  parseProgress,
  saveStep,
} from "./academy-progress";

const position = { stepId: "rowsAndColumns", document: EMPTY_DOCUMENT };

beforeEach(() => academyProgress.set({ completed: [], inProgress: {} }));

describe("saved progress", () => {
  it("rejects data that is not progress", () => {
    for (const value of [null, 3, [], {}, { completed: "all", inProgress: {} }]) {
      expect(parseProgress(value)).toBeNull();
    }
  });

  it("drops only the parts that are no longer valid", () => {
    const parsed = parseProgress({
      completed: ["tables", "removed-lesson", 4],
      inProgress: {
        tables: position,
        databases: { stepId: "removed-step", document: EMPTY_DOCUMENT },
        sql: { stepId: "whatIsSql", document: { tables: "damaged" } },
      },
    });
    expect(parsed).toEqual({ completed: ["tables"], inProgress: { tables: position } });
  });
});

describe("taking lessons", () => {
  it("suggests the first unfinished lesson", () => {
    completeLesson("tables");
    expect(nextLessonId(academyProgress.get())).toBe("databases");
    completeLesson("databases");
    expect(nextLessonId(academyProgress.get())).toBe("first-table");
  });

  it("counts a repeated lesson once", () => {
    completeLesson("tables");
    completeLesson("tables");
    expect(academyProgress.get().completed).toEqual(["tables"]);
  });

  it("keeps the position until it is no longer needed", () => {
    saveStep("tables", position);
    completeLesson("tables");
    expect(academyProgress.get().inProgress).toEqual({ tables: position });
    forgetPosition("tables");
    expect(academyProgress.get().inProgress).toEqual({});
  });
});
