import { MAX_NAME_BYTES, nameByteLength } from "./names";

const MAX_NATIVE_TYPE_LENGTH = 100;
const NATIVE_TYPE = /^[a-z]\w*( \w+)*( ?\(\d+(, ?\d+)*\))?( \w+)*(\[\])*$/i;
const CONTROL_CHARACTER = /\p{Cc}/u;
const CLOSING_BRACKETS: Readonly<Record<string, string>> = { "(": ")", "[": "]" };

export function hasControlCharacter(text: string): boolean {
  return CONTROL_CHARACTER.test(text);
}

/** Accepts type names such as `bigint unsigned` or `numeric(12, 4)[]`, and nothing that could end the column. */
export function isNativeType(text: string): boolean {
  return text.length <= MAX_NATIVE_TYPE_LENGTH && NATIVE_TYPE.test(text);
}

/**
 * True when the text can be placed inside parentheses without ending them or starting another statement.
 * It rejects whatever the supported databases read differently, such as a backslash before a quote.
 */
export function isContainedExpression(sql: string): boolean {
  if (sql.trim() === "") return false;
  const expected: string[] = [];
  let quote: string | null = null;

  for (let index = 0; index < sql.length; index += 1) {
    const character = sql.charAt(index);
    if (character === "\0") return false;
    if (quote) {
      if (character === "\\" && /['"`]/.test(sql.charAt(index + 1))) return false;
      if (character === "]" && expected.includes("]")) return false;
      if (character === quote) quote = null;
      continue;
    }
    if (/['"`]/.test(character)) quote = character;
    else if (/^(;|#|--|\/\*|\$\w*\$)/.test(sql.slice(index))) return false;
    else if (character in CLOSING_BRACKETS) expected.push(CLOSING_BRACKETS[character] ?? "");
    else if (/[)\]]/.test(character) && expected.pop() !== character) return false;
  }
  return quote === null && expected.length === 0;
}

/** PostgreSQL stores enum values as names, so they share the length limit. */
export function isEnumValue(value: string): boolean {
  return value.trim() !== "" && !hasControlCharacter(value) && nameByteLength(value) <= MAX_NAME_BYTES;
}
