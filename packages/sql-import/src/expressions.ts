import type { Dialect } from "@schemapilot/schema-core";
import { quoteName } from "@schemapilot/sql-engine";
import type { Token } from "./lexer";

/**
 * Returns the source text of an expression. MySQL and SQLite names in backticks or brackets lose
 * quotes they do not need, because other databases cannot read those.
 */
export function expressionText(sql: string, tokens: readonly Token[], dialect: Dialect): string {
  const first = tokens[0];
  if (!first) return "";
  let text = "";
  let position = first.start;
  for (const token of tokens) {
    text += sql.slice(position, token.start);
    const source = sql.slice(token.start, token.end);
    const needsRewrite = token.kind === "name" && /^[`[]/.test(source);
    text += needsRewrite ? quoteName(token.value, dialect === "mysql" ? "`" : '"') : source;
    position = token.end;
  }
  return text;
}

/** Removes parentheses that enclose the whole expression. */
export function withoutOuterParentheses(tokens: readonly Token[]): readonly Token[] {
  const isSymbol = (token: Token | undefined, value: string) =>
    token?.kind === "symbol" && token.value === value;
  const openings: number[] = [];
  const partners = new Map<number, number>();
  tokens.forEach((token, index) => {
    if (isSymbol(token, "(")) openings.push(index);
    const opening = isSymbol(token, ")") ? openings.pop() : undefined;
    if (opening !== undefined) partners.set(opening, index);
  });
  let depth = 0;
  while (partners.get(depth) === tokens.length - 1 - depth) depth += 1;
  return tokens.slice(depth, tokens.length - depth);
}
