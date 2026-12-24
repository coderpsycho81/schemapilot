import { describe, expect, it } from "vitest";
import { toFileName } from "./download";

describe("toFileName", () => {
  it.each([
    ["Çiçek dükkânı", "Çiçek dükkânı.json"],
    ["a/b: c?", "a-b- c-.json"],
    ["../secret", "-secret.json"],
    [" ... ", "schema.json"],
  ])("turns %s into %s", (name, expected) => expect(toFileName(name, "json")).toBe(expected));
});
