import { describe, expect, it } from "vitest";
import type { ColumnType } from "./data-types";
import { isDefaultLiteral } from "./default-values";
import { isContainedExpression, isNativeType } from "./expressions";

describe("isContainedExpression", () => {
  it.each([
    "price > 0",
    "status IN ('new', 'it''s; done')",
    "code ~ '^\\d+$'",
    "tags = ANY (ARRAY['a', 'b'])",
    "\"order\" <> '--'",
  ])("accepts %s", (sql) => expect(isContainedExpression(sql)).toBe(true));

  it.each([
    " ",
    "1); DROP TABLE users; --",
    "1; SELECT 1",
    "price > 0 -- comment",
    "price /* comment */ > 0",
    "price > 0 # comment",
    "(price > 0",
    "price > 0)",
    "(price]",
    "name = 'open",
    "name = '\\'; DROP TABLE users; -- '",
    "$$ ' $$; DROP TABLE users; -- '",
    "$tag$ ' $tag$; DROP TABLE users; -- '",
    "['] ; DROP TABLE users; -- ']",
  ])("rejects %s", (sql) => expect(isContainedExpression(sql)).toBe(false));
});

describe("isNativeType", () => {
  it.each(["bigint unsigned", "numeric(12, 4)", "text[]", "timestamp(3) with time zone", "geometry"])(
    "accepts %s",
    (type) => expect(isNativeType(type)).toBe(true),
  );

  it.each(["", "text, evil int", "text); DROP TABLE a", "text -- x", "enum('a')", "a".repeat(101)])(
    "rejects %s",
    (type) => expect(isNativeType(type)).toBe(false),
  );
});

describe("isDefaultLiteral", () => {
  it.each<[ColumnType, string, boolean]>([
    [{ name: "smallint" }, "32767", true],
    [{ name: "smallint" }, "32768", false],
    [{ name: "bigint" }, "-9223372036854775808", true],
    [{ name: "integer" }, "1.5", false],
    [{ name: "decimal", precision: 4, scale: 2 }, "99.99", true],
    [{ name: "decimal", precision: 4, scale: 2 }, "100", false],
    [{ name: "decimal", precision: 4, scale: 2 }, "1.234", false],
    [{ name: "real" }, "1e39", false],
    [{ name: "double" }, "1e39", true],
    [{ name: "boolean" }, "yes", false],
    [{ name: "varchar", length: 2 }, "ığ", true],
    [{ name: "varchar", length: 2 }, "abc", false],
    [{ name: "date" }, "2024-02-29", true],
    [{ name: "date" }, "2023-02-29", false],
    [{ name: "timestamp" }, "2024-01-01 24:00", false],
    [{ name: "json" }, "{a: 1}", false],
    [{ name: "binary" }, "abc", false],
    [{ name: "enum", values: ["a"] }, "b", false],
  ])("%o with %s is %s", (type, value, isValid) => {
    expect(isDefaultLiteral(type, value)).toBe(isValid);
  });
});
