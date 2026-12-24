import type { Dialect } from "@schemapilot/schema-core";
import { SqlSyntaxError } from "./report";

export type TokenKind = "word" | "name" | "text" | "binary" | "number" | "symbol" | "end";

export interface Token {
  kind: TokenKind;
  /** Decoded content: the name without quotes, the text with its escapes resolved. */
  value: string;
  start: number;
  end: number;
  /** Comment lines directly above the token. */
  comment: string;
}

const WORD = /[\p{L}_][\p{L}\p{N}_$]*/uy;
const NUMBER = /(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?/iy;
const SPACE = /\s+/y;
const DOLLAR_TAG = /\$(?:[\p{L}_][\p{L}\p{N}_]*)?\$/uy;
const DELIMITER_COMMAND = /delimiter[ \t]+(\S+)/iy;
const EXECUTABLE_COMMENT = /\/\*!\d*/y;
const COPY_DATA_END = /^\\\.\s*$/m;
const MYSQL_ESCAPES: Readonly<Record<string, string>> = {
  n: "\n",
  r: "\r",
  t: "\t",
  b: "\b",
  0: "\0",
  Z: "\x1a",
};
const POSTGRESQL_ESCAPES: Readonly<Record<string, string>> = { n: "\n", r: "\r", t: "\t", b: "\b", f: "\f" };

/** Splits SQL into tokens, following the quoting and comment rules of one database. */
export class Lexer {
  private position = 0;
  private delimiter = ";";
  private comment: { text: string; end: number } | null = null;
  private isInExecutableComment = false;

  constructor(
    private readonly sql: string,
    private readonly dialect: Dialect,
  ) {}

  /** Returns null at the end of the text. */
  next(): Token | null {
    this.skipSpace();
    if (this.position >= this.sql.length) return null;
    const start = this.position;
    const comment = this.commentAbove(start);
    this.comment = null;
    const { kind, value } = this.read();
    return { kind, value, start, end: this.position, comment };
  }

  /** Skips the data lines that follow a COPY ... FROM stdin statement. */
  skipCopyData(): void {
    const rest = COPY_DATA_END.exec(this.sql.slice(this.position));
    this.position = rest ? this.position + rest.index + rest[0].length : this.sql.length;
  }

  /** Continues after the next statement end, to recover from text that cannot be split. */
  skipBrokenText(): void {
    const next = this.sql.indexOf(this.delimiter, this.position + 1);
    this.position = next < 0 ? this.sql.length : next + this.delimiter.length;
  }

  private match(pattern: RegExp): RegExpExecArray | null {
    pattern.lastIndex = this.position;
    const match = pattern.exec(this.sql);
    if (match) this.position = pattern.lastIndex;
    return match;
  }

  private startsWith(text: string): boolean {
    return this.sql.startsWith(text, this.position);
  }

  /** Looks back only as far as the nearest text, because dumps hold lines of many megabytes. */
  private isAtLineStart(): boolean {
    for (let index = this.position - 1; index >= 0; index -= 1) {
      const character = this.sql.charAt(index);
      if (character === "\n") return true;
      if (character.trim() !== "") return false;
    }
    return true;
  }

  private lineEnd(): number {
    const end = this.sql.indexOf("\n", this.position);
    return end < 0 ? this.sql.length : end;
  }

  private commentAbove(start: number): string {
    if (!this.comment) return "";
    const gap = this.sql.slice(this.comment.end, start);
    return gap.split("\n").length === 2 && gap.trim() === "" ? this.comment.text : "";
  }

  private readLineComment(markLength: number): void {
    const isOnOwnLine = this.isAtLineStart();
    const start = this.position;
    const end = this.lineEnd();
    this.position = end;
    if (!isOnOwnLine) return;
    const text = this.sql.slice(start + markLength, end).trim();
    const above = this.commentAbove(start);
    this.comment = { text: above ? `${above} ${text}` : text, end };
  }

  private skipBlockComment(): void {
    const start = this.position;
    let depth = 0;
    do {
      if (this.startsWith("/*") && (depth === 0 || this.dialect === "postgresql")) {
        depth += 1;
        this.position += 2;
      } else if (this.startsWith("*/")) {
        depth -= 1;
        this.position += 2;
      } else {
        this.position += 1;
      }
      if (this.position > this.sql.length) throw new SqlSyntaxError(start, "/*");
    } while (depth > 0);
  }

  private skipSpace(): void {
    for (;;) {
      if (this.match(SPACE)) continue;
      if (this.startsWith("--")) this.readLineComment(2);
      else if (this.dialect === "mysql" && this.startsWith("#")) this.readLineComment(1);
      else if (this.dialect === "mysql" && this.match(EXECUTABLE_COMMENT)) this.isInExecutableComment = true;
      else if (this.startsWith("/*")) this.skipBlockComment();
      else if (this.isInExecutableComment && this.startsWith("*/")) {
        this.position += 2;
        this.isInExecutableComment = false;
      } else if (this.dialect === "mysql" && this.isAtLineStart() && this.readDelimiterCommand()) continue;
      else return;
    }
  }

  private readDelimiterCommand(): boolean {
    const match = this.match(DELIMITER_COMMAND);
    if (match?.[1]) this.delimiter = match[1];
    return match !== null;
  }

  private read(): { kind: TokenKind; value: string } {
    const character = this.sql.charAt(this.position);
    if (this.startsWith(this.delimiter)) {
      this.position += this.delimiter.length;
      return { kind: "end", value: this.delimiter };
    }
    if (this.dialect === "postgresql") {
      if (character === "\\" && this.isAtLineStart()) return this.readClientCommand();
      const tag = this.match(DOLLAR_TAG)?.[0];
      if (tag) return { kind: "text", value: this.readUntil(tag) };
    }
    if (character === "'") return { kind: "text", value: this.readQuoted("'", this.dialect === "mysql") };
    if (character === '"') {
      return this.dialect === "mysql"
        ? { kind: "text", value: this.readQuoted('"', true) }
        : { kind: "name", value: this.readQuoted('"', false) };
    }
    if (character === "`" && this.dialect !== "postgresql") {
      return { kind: "name", value: this.readQuoted("`", false) };
    }
    if (character === "[" && this.dialect === "sqlite") {
      this.position += 1;
      return { kind: "name", value: this.readUntil("]") };
    }

    const word = this.match(WORD)?.[0];
    if (word) return this.readPrefixedText(word) ?? { kind: "word", value: word };
    const number = this.match(NUMBER)?.[0];
    if (number) return { kind: "number", value: number };
    if (this.startsWith("::")) {
      this.position += 2;
      return { kind: "symbol", value: "::" };
    }
    this.position += 1;
    return { kind: "symbol", value: character };
  }

  /** Text that starts with a letter, such as X'00ff', E'a\n' or _utf8mb4'a'. */
  private readPrefixedText(prefix: string): { kind: TokenKind; value: string } | null {
    if (!this.startsWith("'")) return null;
    const isPostgresql = this.dialect === "postgresql";
    if (/^x$/i.test(prefix)) return { kind: "binary", value: this.readQuoted("'", false) };
    if (isPostgresql && /^e$/i.test(prefix)) return { kind: "text", value: this.readQuoted("'", true) };
    if (/^n$/i.test(prefix) || (this.dialect === "mysql" && prefix.startsWith("_"))) {
      return { kind: "text", value: this.readQuoted("'", this.dialect === "mysql") };
    }
    return null;
  }

  private readClientCommand(): { kind: TokenKind; value: string } {
    const start = this.position;
    this.position = this.lineEnd();
    return { kind: "end", value: this.sql.slice(start, this.position).trim() };
  }

  private readUntil(mark: string): string {
    const start = this.position;
    const end = this.sql.indexOf(mark, start);
    if (end < 0) throw new SqlSyntaxError(start - 1, this.sql.slice(start - 1, start + 1));
    this.position = end + mark.length;
    return this.sql.slice(start, end);
  }

  private readQuoted(quote: string, hasEscapes: boolean): string {
    const start = this.position;
    let value = "";
    this.position += 1;
    while (this.position < this.sql.length) {
      const character = this.sql.charAt(this.position);
      const following = this.sql.charAt(this.position + 1);
      if (character === quote && following !== quote) {
        this.position += 1;
        return value;
      }
      if (character === quote) {
        value += quote;
        this.position += 2;
      } else if (hasEscapes && character === "\\" && following) {
        value += this.decodeEscape(following);
        this.position += 2;
      } else {
        value += character;
        this.position += 1;
      }
    }
    this.position = start;
    throw new SqlSyntaxError(start, quote);
  }

  private decodeEscape(character: string): string {
    if (this.dialect === "postgresql") return POSTGRESQL_ESCAPES[character] ?? character;
    return MYSQL_ESCAPES[character] ?? (/[%_]/.test(character) ? `\\${character}` : character);
  }
}
