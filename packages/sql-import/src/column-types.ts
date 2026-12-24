import {
  createColumnType,
  isNativeType,
  MAX_CHAR_LENGTH,
  MAX_DECIMAL_PRECISION,
  MAX_DECIMAL_SCALE,
  MAX_VARCHAR_LENGTH,
  type Column,
  type ColumnType,
  type Dialect,
} from "@schemapilot/schema-core";
import { generatedType } from "@schemapilot/sql-engine";
import type { TokenReader } from "./token-reader";

/** Words that can follow the first word of a type. Anything else belongs to the column's rules. */
const TYPE_CONTINUATIONS = new Set([
  "PRECISION",
  "VARYING",
  "VARCHAR",
  "CHARACTER",
  "CHAR",
  "UNSIGNED",
  "SIGNED",
  "ZEROFILL",
  "WITH",
  "WITHOUT",
  "TIME",
  "ZONE",
  "LARGE",
  "OBJECT",
  "BIG",
  "INT",
  "ARRAY",
]);

type TypeName = ColumnType["name"];

const COMMON_NAMES: Readonly<Record<string, TypeName>> = {
  smallint: "smallint",
  int2: "smallint",
  tinyint: "smallint",
  int: "integer",
  integer: "integer",
  int4: "integer",
  mediumint: "integer",
  bigint: "bigint",
  int8: "bigint",
  "big int": "bigint",
  decimal: "decimal",
  numeric: "decimal",
  dec: "decimal",
  fixed: "decimal",
  real: "real",
  float4: "real",
  double: "double",
  "double precision": "double",
  float8: "double",
  boolean: "boolean",
  bool: "boolean",
  varchar: "varchar",
  "character varying": "varchar",
  "char varying": "varchar",
  "varying character": "varchar",
  nvarchar: "varchar",
  "national varchar": "varchar",
  char: "char",
  character: "char",
  nchar: "char",
  bpchar: "char",
  text: "text",
  tinytext: "text",
  mediumtext: "text",
  longtext: "text",
  clob: "text",
  date: "date",
  time: "time",
  "time without time zone": "time",
  datetime: "timestamp",
  timestamp: "timestamp",
  "timestamp without time zone": "timestamp",
  timestamptz: "timestamptz",
  "timestamp with time zone": "timestamptz",
  uuid: "uuid",
  json: "json",
  jsonb: "json",
  bytea: "binary",
  blob: "binary",
  tinyblob: "binary",
  mediumblob: "binary",
  longblob: "binary",
  binary: "binary",
  varbinary: "binary",
};

/** Names that mean something else in one database than in the others. */
const DIALECT_NAMES: Readonly<Record<Dialect, Readonly<Record<string, TypeName>>>> = {
  postgresql: { float: "double" },
  mysql: { float: "real", real: "double", timestamp: "timestamptz", year: "smallint" },
  sqlite: { float: "double", real: "double" },
};

const SERIAL_TYPES: Readonly<Record<string, TypeName>> = {
  smallserial: "smallint",
  serial2: "smallint",
  serial: "integer",
  serial4: "integer",
  bigserial: "bigint",
  serial8: "bigint",
};

export interface ImportedType {
  type: ColumnType;
  nativeTypes: Column["nativeTypes"];
  /** Set by types such as SERIAL that number rows by themselves. */
  isSerial: boolean;
  /** False when the exact type is lost. */
  isExact: boolean;
}

interface TypeSyntax {
  /** Lowercase words, without the length. */
  name: string;
  /** Numbers in parentheses. */
  sizes: number[];
  isUnsigned: boolean;
  isArray: boolean;
  text: string;
}

function sized(name: TypeName, sizes: number[], dialect: Dialect): ColumnType {
  const [first, second] = sizes;
  if (name === "varchar") {
    if (first === undefined || first < 1 || first > MAX_VARCHAR_LENGTH) return { name: "text" };
    return { name, length: first };
  }
  if (name === "char") {
    const length = first ?? 1;
    if (length >= 1 && length <= MAX_CHAR_LENGTH) return { name, length };
    return length <= MAX_VARCHAR_LENGTH ? { name: "varchar", length: Math.max(length, 1) } : { name: "text" };
  }
  if (name === "decimal") {
    if (first === undefined && dialect !== "mysql") return { name, precision: 38, scale: 10 };
    const precision = Math.min(Math.max(first ?? 10, 1), MAX_DECIMAL_PRECISION);
    return { name, precision, scale: Math.min(second ?? 0, precision, MAX_DECIMAL_SCALE) };
  }
  return createColumnType(name);
}

function chooseType({ name, sizes, isUnsigned, isArray }: TypeSyntax, dialect: Dialect): ColumnType | null {
  if (isArray) return { name: "text" };
  if (dialect === "mysql" && name === "tinyint" && sizes[0] === 1 && !isUnsigned) return { name: "boolean" };
  const typeName = DIALECT_NAMES[dialect][name] ?? COMMON_NAMES[name];
  return typeName ? sized(typeName, sizes, dialect) : null;
}

/** MySQL ignores the display width of whole numbers, and both spellings of a type mean the same. */
function isGeneratedType(type: ColumnType, syntax: TypeSyntax, dialect: Dialect): boolean {
  if (syntax.isUnsigned || syntax.isArray || /zerofill/i.test(syntax.text)) return false;
  const generated = generatedType({ type }, dialect).toLowerCase().replaceAll(" ", "");
  const written = syntax.text.toLowerCase().replace(/\s/g, "");
  if (written === generated || (type.name === "boolean" && dialect === "mysql")) return true;
  if (dialect === "sqlite")
    return /^int(eger)?$/.test(written) && generated === "integer" && written === generated;
  const canonical = DIALECT_NAMES[dialect][syntax.name] ?? COMMON_NAMES[syntax.name];
  if (canonical !== type.name) return false;
  if (["json", "tinyint", "mediumint", "year", "bpchar", "nvarchar", "nchar"].includes(syntax.name))
    return false;
  if (/^(tiny|medium|long)|binary$/.test(syntax.name)) return false;
  switch (type.name) {
    case "smallint":
    case "integer":
    case "bigint":
      return true;
    case "varchar":
      return syntax.sizes[0] === type.length;
    case "char":
      return (syntax.sizes[0] ?? 1) === type.length;
    case "decimal":
      return (
        (syntax.sizes.length > 0 || dialect === "mysql") &&
        (syntax.sizes[0] ?? 10) === type.precision &&
        (syntax.sizes[1] ?? 0) === type.scale
      );
    default:
      return syntax.sizes.length === 0;
  }
}

function readSyntax(reader: TokenReader): TypeSyntax & { firstToken: string } {
  const start = reader.offset;
  const first = reader.next();
  if (first.kind !== "word" && first.kind !== "name") throw reader.unexpected();
  let name = first.value;
  if (reader.acceptSymbol(".")) name = reader.next().value;
  const words = [name];
  let sizes: number[] = [];
  let isArray = false;

  for (;;) {
    if (reader.isAnyWord(TYPE_CONTINUATIONS) && !(reader.isWord("CHARACTER") && reader.isWord("SET", 1))) {
      const word = reader.next().value;
      if (/^array$/i.test(word)) isArray = true;
      else words.push(word);
    } else if (reader.isSymbol("(")) {
      sizes = reader
        .group()
        .tokens.filter(({ kind }) => kind === "number")
        .map(({ value }) => Number(value));
    } else if (reader.acceptSymbol("[")) {
      if (reader.peek()?.kind === "number") reader.next();
      reader.expectSymbol("]");
      isArray = true;
    } else {
      break;
    }
  }
  const lowercase = words.map((word) => word.toLowerCase());
  return {
    name: lowercase.filter((word) => !["unsigned", "signed", "zerofill"].includes(word)).join(" "),
    sizes,
    isUnsigned: lowercase.includes("unsigned"),
    isArray,
    text: reader.textFrom(start),
    firstToken: name,
  };
}

/** Reads a column type. `enums` holds the types that earlier CREATE TYPE statements defined. */
export function readType(
  reader: TokenReader,
  dialect: Dialect,
  enums: ReadonlyMap<string, string[]>,
): ImportedType {
  const exact = { nativeTypes: {}, isSerial: false, isExact: true };

  if (dialect === "mysql" && reader.isWord("ENUM")) {
    reader.next();
    const values = reader
      .group()
      .tokens.filter(({ kind }) => kind === "text")
      .map(({ value }) => value);
    return { ...exact, type: { name: "enum", values } };
  }
  if (dialect === "mysql" && reader.isWord("SET")) {
    reader.next();
    reader.group();
    return { ...exact, type: { name: "text" }, isExact: false };
  }

  const syntax = readSyntax(reader);
  if (dialect === "postgresql") {
    const values = enums.get(syntax.firstToken) ?? enums.get(syntax.firstToken.toLowerCase());
    if (values && !syntax.isArray) return { ...exact, type: { name: "enum", values: [...values] } };
    const serial = SERIAL_TYPES[syntax.name];
    if (serial) return { ...exact, type: createColumnType(serial), isSerial: true };
  }

  const known = chooseType(syntax, dialect);
  const type = known ?? { name: "text" };
  if (known && isGeneratedType(known, syntax, dialect)) return { ...exact, type };
  const native = syntax.text
    .replace(/\s+/g, " ")
    .replace(/ ?\( ?/g, "(")
    .replace(/ \)/g, ")");
  return isNativeType(native)
    ? { ...exact, type, nativeTypes: { [dialect]: native } }
    : { ...exact, type, isExact: false };
}
