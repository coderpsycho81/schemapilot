import type { Dialect } from "@schemapilot/schema-core";
import { Lexer, type Token } from "./lexer";
import { SqlSyntaxError } from "./report";

export interface Statement {
  tokens: Token[];
  /** Set when the text could not be split into tokens. */
  error?: SqlSyntaxError;
}

function isWord(token: Token | undefined, ...words: string[]): boolean {
  return token?.kind === "word" && words.includes(token.value.toUpperCase());
}

/** Bodies of triggers and routines hold semicolons that do not end the statement. */
function mayHaveBody(tokens: readonly Token[]): boolean {
  return (
    isWord(tokens[0], "CREATE") &&
    tokens.slice(1, 8).some((token) => isWord(token, "TRIGGER", "FUNCTION", "PROCEDURE"))
  );
}

function readsData(tokens: readonly Token[]): boolean {
  const from = tokens.findIndex((token) => isWord(token, "FROM"));
  return isWord(tokens[0], "COPY") && isWord(tokens[from + 1], "STDIN");
}

export function splitStatements(sql: string, dialect: Dialect): Statement[] {
  const lexer = new Lexer(sql, dialect);
  const statements: Statement[] = [];
  let tokens: Token[] = [];
  let bodyDepth = 0;

  function finish() {
    if (tokens.length > 0) statements.push({ tokens });
    tokens = [];
    bodyDepth = 0;
  }

  for (;;) {
    let token: Token | null;
    try {
      token = lexer.next();
    } catch (error) {
      if (!(error instanceof SqlSyntaxError)) throw error;
      statements.push({ tokens, error });
      tokens = [];
      lexer.skipBrokenText();
      continue;
    }
    if (!token) break;
    if (token.kind !== "end") {
      if (isWord(token, "BEGIN", "CASE") && mayHaveBody(tokens)) bodyDepth += 1;
      if (isWord(token, "END") && bodyDepth > 0) bodyDepth -= 1;
      tokens.push(token);
    } else if (token.value.startsWith("\\")) {
      finish();
      statements.push({ tokens: [token] });
    } else if (bodyDepth > 0) {
      tokens.push(token);
    } else {
      const hasData = readsData(tokens);
      finish();
      if (hasData) lexer.skipCopyData();
    }
  }
  finish();
  return statements;
}
