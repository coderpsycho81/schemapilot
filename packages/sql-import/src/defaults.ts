import {
  isContainedExpression,
  isDefaultLiteral,
  typeFamily,
  type ColumnDefault,
  type ColumnType,
  type Dialect,
} from "@schemapilot/schema-core";
import { randomUuidDefault } from "@schemapilot/sql-engine";
import { expressionText, withoutOuterParentheses } from "./expressions";
import type { Token } from "./lexer";

type DateTypeName = "date" | "time" | "timestamp" | "timestamptz";

/** Functions that return the moment a row is added, for each type of column. */
const NOW_FUNCTIONS: Readonly<Record<DateTypeName, readonly string[]>> = {
  date: ["current_date", "curdate"],
  time: ["current_time", "localtime", "curtime"],
  timestamp: ["current_timestamp", "localtimestamp", "now", "transaction_timestamp"],
  timestamptz: ["current_timestamp", "localtimestamp", "now", "transaction_timestamp"],
};

export type ImportedDefault =
  | { kind: "none" }
  /** The value comes from a sequence, so the column numbers its rows. */
  | { kind: "sequence" }
  | { kind: "value"; value: ColumnDefault; type: ColumnType }
  | { kind: "unsupported" };

function compact(text: string): string {
  return text.replace(/\s+/g, "").toLowerCase();
}

function isSymbol(token: Token | undefined, value: string): boolean {
  return token?.kind === "symbol" && token.value === value;
}

/** Removes a cast after a single value, such as `'new'::order_status`. */
function withoutCast(tokens: readonly Token[]): readonly Token[] {
  const cast = tokens.findIndex((token) => isSymbol(token, "::"));
  const isSimpleCast =
    cast > 0 &&
    tokens.slice(cast + 1).every((token) => token.kind !== "symbol" || /[.()[\],]/.test(token.value));
  return isSimpleCast ? withoutOuterParentheses(tokens.slice(0, cast)) : tokens;
}

/** The value of `CAST('…' AS JSON)`, which MySQL needs around JSON defaults. */
function jsonCast(tokens: readonly Token[]): Token | undefined {
  const [cast, open, value, as, json] = tokens;
  const isCast = tokens.length === 6 && /^cast$/i.test(cast?.value ?? "") && isSymbol(open, "(");
  return isCast && /^as$/i.test(as?.value ?? "") && /^json$/i.test(json?.value ?? "") ? value : undefined;
}

function literalValue(tokens: readonly Token[], type: ColumnType): string | null {
  const [first, second, ...others] = tokens;
  if (!first || others.length > 0) return null;
  if (second) {
    const isSigned = first.kind === "symbol" && /[+-]/.test(first.value) && second.kind === "number";
    return isSigned ? first.value + second.value : null;
  }
  if (type.name === "boolean") {
    if (/^(true|t|1)$/i.test(first.value)) return "true";
    if (/^(false|f|0)$/i.test(first.value)) return "false";
  }
  if (type.name === "binary") {
    if (first.kind === "binary") return first.value;
    return first.kind === "text" && first.value.startsWith("\\x") ? first.value.slice(2) : null;
  }
  return first.kind === "text" || first.kind === "number" ? first.value : null;
}

function isNow(tokens: readonly Token[], name: DateTypeName): boolean {
  const [first, open, close, ...others] = tokens;
  const isCall = open === undefined || (isSymbol(open, "(") && isSymbol(close, ")") && others.length === 0);
  return first?.kind === "word" && isCall && NOW_FUNCTIONS[name].includes(first.value.toLowerCase());
}

/** SQLite keeps dates and UUIDs as text, so the default shows what the column is for. */
function impliedType(tokens: readonly Token[], text: string, type: ColumnType, dialect: Dialect): ColumnType {
  const isUuidText =
    (dialect === "mysql" && type.name === "char" && type.length === 36) ||
    (dialect === "sqlite" && type.name === "text");
  if (isUuidText && isRandomUuid(text, dialect)) return { name: "uuid" };
  if (dialect !== "sqlite" || type.name !== "text") return type;
  const name = (["date", "time", "timestamp"] as const).find((candidate) => isNow(tokens, candidate));
  return name ? { name } : type;
}

function isRandomUuid(text: string, dialect: Dialect): boolean {
  if (dialect === "postgresql" && /^(public\.)?uuid_generate_v4\(\)$/i.test(text)) return true;
  const wrapped = compact(text);
  const generated = compact(randomUuidDefault(dialect));
  return wrapped === generated || `(${wrapped})` === generated;
}

/** Reads a default. The type can change when the default shows a more specific one. */
export function readDefault(
  sql: string,
  source: readonly Token[],
  declaredType: ColumnType,
  dialect: Dialect,
): ImportedDefault {
  const tokens = withoutOuterParentheses(source);
  const bare = withoutCast(tokens);
  const text = expressionText(sql, tokens, dialect);
  if (bare.length === 1 && bare[0]?.kind === "word" && /^null$/i.test(bare[0].value)) return { kind: "none" };
  if (tokens[0]?.kind === "word" && /^nextval$/i.test(tokens[0].value)) return { kind: "sequence" };

  const type = impliedType(tokens, text, declaredType, dialect);
  if (type.name === "uuid" && isRandomUuid(text, dialect))
    return { kind: "value", value: { kind: "uuid" }, type };
  if (typeFamily(type) === "date" && isNow(bare, type.name as DateTypeName)) {
    return { kind: "value", value: { kind: "now" }, type };
  }

  const json = type.name === "json" ? jsonCast(tokens) : undefined;
  const literal = json?.value ?? literalValue(bare, type);
  if (literal !== null && isDefaultLiteral(type, literal)) {
    return { kind: "value", value: { kind: "literal", value: literal }, type };
  }
  return isContainedExpression(text)
    ? { kind: "value", value: { kind: "expression", sql: text }, type }
    : { kind: "unsupported" };
}
