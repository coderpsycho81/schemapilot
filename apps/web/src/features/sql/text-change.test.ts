import { describe, expect, it } from "vitest";
import { findTextChange } from "./text-change";

describe("findTextChange", () => {
  it.each([
    ["", "abc"],
    ["abc", ""],
    ["aaa", "aaaa"],
    ["one two three", "one 2 three"],
    ["abab", "ab"],
  ])("turns %o into %o", (before, after) => {
    const change = findTextChange(before, after);
    expect(change && before.slice(0, change.from) + change.insert + before.slice(change.to)).toBe(after);
  });

  it("leaves the unchanged parts alone", () => {
    expect(findTextChange("one two three", "one 2 three")).toEqual({ from: 4, to: 7, insert: "2" });
    expect(findTextChange("same", "same")).toBeNull();
  });
});
