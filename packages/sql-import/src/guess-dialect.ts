import type { Dialect } from "@schemapilot/schema-core";

const SIGNS: readonly [Dialect, RegExp][] = [
  ["sqlite", /\bAUTOINCREMENT\b|^\s*PRAGMA\b|\bWITHOUT\s+ROWID\b|\bsqlite_sequence\b/im],
  ["mysql", /\bAUTO_INCREMENT\b|\bENGINE\s*=|^\s*`|\bTABLE\s+(IF NOT EXISTS\s+)?`|\/\*!\d/im],
  [
    "postgresql",
    /\b(BIG|SMALL)?SERIAL\b|\bAS\s+(IDENTITY|ENUM)\b|::\w|\b(JSONB|BYTEA|TIMESTAMPTZ)\b|^SET\s+search_path/im,
  ],
];

/** Looks for syntax that only one database uses. Returns null when the text could be for any of them. */
export function guessDialect(sql: string): Dialect | null {
  return SIGNS.find(([, sign]) => sign.test(sql))?.[0] ?? null;
}
