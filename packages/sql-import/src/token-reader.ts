import type { Token } from "./lexer";
import { SqlSyntaxError } from "./report";

/** Walks through the tokens of one statement. */
export class TokenReader {
  private index = 0;

  constructor(
    readonly sql: string,
    readonly tokens: readonly Token[],
    /** Where the statement ends, for errors about missing text. */
    private readonly end = tokens.at(-1)?.end ?? 0,
  ) {}

  peek(ahead = 0): Token | undefined {
    return this.tokens[this.index + ahead];
  }

  get isDone(): boolean {
    return this.index >= this.tokens.length;
  }

  next(): Token {
    const token = this.peek();
    if (!token) throw this.unexpected();
    this.index += 1;
    return token;
  }

  unexpected(): SqlSyntaxError {
    const token = this.peek();
    if (token) return new SqlSyntaxError(token.start, this.sql.slice(token.start, token.end));
    const last = this.tokens.at(-1);
    return new SqlSyntaxError(last?.start ?? this.end, last ? this.sql.slice(last.start, last.end) : "");
  }

  isWord(word: string, ahead = 0): boolean {
    const token = this.peek(ahead);
    return token?.kind === "word" && token.value.toUpperCase() === word;
  }

  isAnyWord(words: ReadonlySet<string>): boolean {
    const token = this.peek();
    return token?.kind === "word" && words.has(token.value.toUpperCase());
  }

  /** Whether the next tokens are exactly these space-separated words. */
  isPhrase(phrase: string): boolean {
    return phrase.split(" ").every((word, ahead) => this.isWord(word, ahead));
  }

  accept(phrase: string): boolean {
    if (!this.isPhrase(phrase)) return false;
    this.index += phrase.split(" ").length;
    return true;
  }

  expect(phrase: string): void {
    if (!this.accept(phrase)) throw this.unexpected();
  }

  isSymbol(symbol: string, ahead = 0): boolean {
    const token = this.peek(ahead);
    return token?.kind === "symbol" && token.value === symbol;
  }

  acceptSymbol(symbol: string): boolean {
    if (!this.isSymbol(symbol)) return false;
    this.index += 1;
    return true;
  }

  expectSymbol(symbol: string): void {
    if (!this.acceptSymbol(symbol)) throw this.unexpected();
  }

  /** Reads a parenthesized group and returns the tokens inside it. */
  group(): TokenReader {
    this.expectSymbol("(");
    const start = this.index;
    let depth = 1;
    while (depth > 0) {
      const token = this.next();
      if (token.kind !== "symbol") continue;
      if (token.value === "(") depth += 1;
      else if (token.value === ")") depth -= 1;
    }
    return new TokenReader(
      this.sql,
      this.tokens.slice(start, this.index - 1),
      this.tokens[this.index - 1]?.start,
    );
  }

  /** Reads until a comma outside parentheses, or until `stop` matches, and returns what it passed. */
  until(stop: (reader: TokenReader) => boolean = () => false): Token[] {
    const start = this.index;
    while (!this.isDone && !this.isSymbol(",") && !stop(this)) {
      if (this.isSymbol("(")) this.group();
      else this.next();
    }
    return this.tokens.slice(start, this.index);
  }

  rest(): Token[] {
    const rest = this.tokens.slice(this.index);
    this.index = this.tokens.length;
    return rest;
  }

  text(tokens: readonly Token[]): string {
    const first = tokens[0];
    const last = tokens.at(-1);
    return first && last ? this.sql.slice(first.start, last.end) : "";
  }

  /** The source text of everything read since `start`. */
  textFrom(start: number): string {
    return this.text(this.tokens.slice(start, this.index));
  }

  get offset(): number {
    return this.index;
  }
}
