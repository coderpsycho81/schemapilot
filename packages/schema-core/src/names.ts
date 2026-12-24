/** PostgreSQL truncates longer identifiers, and it has the lowest limit of the supported databases. */
export const MAX_NAME_BYTES = 63;

/** The length in UTF-8. Counting is much faster than encoding, and this runs for every name on every edit. */
export function nameByteLength(name: string): number {
  let length = 0;
  for (const character of name) {
    const codePoint = character.codePointAt(0) ?? 0;
    length += codePoint < 0x80 ? 1 : codePoint < 0x800 ? 2 : codePoint < 0x10000 ? 3 : 4;
  }
  return length;
}

/** Databases may compare names without regard to case, so names that differ only in case collide. */
export function normalizeName(name: string): string {
  return name.trim().toLowerCase();
}

export function uniqueName(base: string, existing: readonly string[]): string {
  const taken = new Set(existing.map(normalizeName));
  if (!taken.has(normalizeName(base))) return base;
  let suffix = 2;
  while (taken.has(normalizeName(`${base}_${suffix}`))) suffix += 1;
  return `${base}_${suffix}`;
}

/** Turns common English plurals into a prefix for key columns, so `categories` becomes `category`. */
export function singularize(name: string): string {
  if (/ies$/i.test(name) && name.length > 4) return `${name.slice(0, -3)}y`;
  if (/(ss|x|ch|sh)es$/i.test(name)) return name.slice(0, -2);
  if (/s$/i.test(name) && !/(ss|us|is)$/i.test(name) && name.length > 2) return name.slice(0, -1);
  return name;
}
