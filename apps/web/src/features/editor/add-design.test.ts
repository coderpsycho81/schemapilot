import {
  addTable,
  buildProposal,
  EMPTY_DOCUMENT,
  parseProposal,
  validateSchema,
} from "@schemapilot/schema-core";
import { generateSql } from "@schemapilot/sql-engine";
import { describe, expect, it } from "vitest";
import example from "../../../../../tests/fixtures/schema-proposal.json";
import { addDesign } from "./add-design";

const proposal = parseProposal(example);
if (!proposal) throw new Error("The example proposal is not valid");

describe("addDesign", () => {
  it("keeps existing tables and places new ones below them", () => {
    const current = addTable(EMPTY_DOCUMENT, { id: "a", name: "orders", position: { x: 400, y: 200 } });
    const addition = buildProposal(proposal, ["orders"]);
    const result = addDesign(current, addition);

    expect(result.tables[0]).toBe(current.tables[0]);
    expect(result.layout["a"]).toEqual({ x: 400, y: 200 });
    expect(validateSchema(result)).toEqual([]);
    for (const { id } of addition.tables) expect(result.layout[id]?.y).toBeGreaterThan(268);
  });

  it.each(["postgresql", "mysql", "sqlite"] as const)("leads to complete SQL for %s", (dialect) => {
    const result = addDesign(EMPTY_DOCUMENT, buildProposal(proposal, []));
    expect(generateSql(result, dialect).status).toBe("ready");
  });
});
