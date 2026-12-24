import { MAX_NAME_BYTES, nameByteLength, normalizeName } from "@schemapilot/schema-core";
import { RESERVED_WORDS } from "./reserved-words";

const PLAIN_NAME = /^[a-z_][a-z0-9_]*$/;

/** Leaves ordinary names bare. Reserved words, capitals and other characters need quotes. */
export function quoteName(name: string, quote: '"' | "`"): string {
  if (PLAIN_NAME.test(name) && !RESERVED_WORDS.has(name)) return name;
  return `${quote}${name.replaceAll(quote, quote + quote)}${quote}`;
}

function truncate(name: string, maxBytes: number): string {
  let result = "";
  for (const character of name) {
    if (nameByteLength(result + character) > maxBytes) break;
    result += character;
  }
  return result;
}

/** Hands out names for constraints and indexes, which some databases keep in one list with the tables. */
export function createNameAllocator(taken: readonly string[]): (parts: string[], suffix?: string) => string {
  const used = new Set(taken.map(normalizeName));
  return (parts, suffix = "") => {
    const base = parts.join("_");
    for (let attempt = 1; ; attempt += 1) {
      const ending = suffix + (attempt > 1 ? `_${attempt}` : "");
      const name = truncate(base, MAX_NAME_BYTES - nameByteLength(ending)) + ending;
      if (used.has(normalizeName(name))) continue;
      used.add(normalizeName(name));
      return name;
    }
  };
}
