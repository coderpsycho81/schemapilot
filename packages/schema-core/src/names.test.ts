import * as fc from "fast-check";
import { expect, it } from "vitest";
import { nameByteLength } from "./names";

it("measures names the way databases store them", async () => {
  const encoder = new TextEncoder();
  await fc.assert(
    fc.property(fc.string({ unit: "binary" }), (name) => {
      expect(nameByteLength(name)).toBe(encoder.encode(name).length);
    }),
  );
});
