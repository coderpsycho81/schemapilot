import en from "@messages/en.json";
import tr from "@messages/tr.json";
import { describe, expect, it } from "vitest";

type Catalog = { [key: string]: string | Catalog };

function flatten(catalog: Catalog, prefix = ""): [key: string, message: string][] {
  return Object.entries(catalog).flatMap(([key, value]) =>
    typeof value === "string"
      ? [[prefix + key, value] as [string, string]]
      : flatten(value, `${prefix}${key}.`),
  );
}

function placeholders(message: string): string[] {
  return [...message.matchAll(/\{(\w+)\s*[,}]/g)].map((match) => match[1] ?? "").sort();
}

const english = new Map(flatten(en));
const turkish = new Map(flatten(tr));

describe("translation catalogs", () => {
  it("define the same keys", () => {
    expect([...turkish.keys()].sort()).toEqual([...english.keys()].sort());
  });

  it("contain no empty messages", () => {
    const empty = [...english, ...turkish].filter(([, message]) => message.trim() === "");
    expect(empty).toEqual([]);
  });

  it("use the same placeholders", () => {
    for (const [key, message] of english) {
      expect(placeholders(turkish.get(key) ?? ""), key).toEqual(placeholders(message));
    }
  });
});
