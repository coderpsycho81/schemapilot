import type { ColumnType } from "./data-types";

const INTEGER_BITS = { smallint: 16n, integer: 32n, bigint: 64n } as const;
const DATE = /^(\d{4})-(\d{2})-(\d{2})$/;
const TIME = /^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/;
const NUMBER = /^[+-]?\d+(\.\d+)?(e[+-]?\d+)?$/i;
const UUID = /^[\da-f]{8}(-[\da-f]{4}){3}-[\da-f]{12}$/i;
/** The earliest year that every supported database stores reliably. */
const MIN_YEAR = 1000;

function isInteger(value: string, bits: bigint): boolean {
  if (!/^[+-]?\d+$/.test(value)) return false;
  const number = BigInt(value.replace(/^\+/, ""));
  const limit = 2n ** (bits - 1n);
  return number >= -limit && number < limit;
}

function isDecimal(value: string, precision: number, scale: number): boolean {
  const [, whole = "", fraction = ""] = /^[+-]?0*(\d*)(?:\.(\d+))?$/.exec(value) ?? [];
  return (
    NUMBER.test(value) && !/e/i.test(value) && whole.length <= precision - scale && fraction.length <= scale
  );
}

function isFloat(value: string, round: (number: number) => number): boolean {
  if (!NUMBER.test(value)) return false;
  const number = round(Number(value));
  const isZero = !/[1-9]/.test(value.replace(/e.*$/i, ""));
  return Number.isFinite(number) && (number !== 0 || isZero);
}

function isDate(value: string): boolean {
  const [, year, month, day] = (DATE.exec(value) ?? []).map(Number);
  if (year === undefined || month === undefined || day === undefined || year < MIN_YEAR) return false;
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
}

function isTimestamp(value: string): boolean {
  const [date = "", time = "", ...rest] = value.split(/[ T]/);
  return rest.length === 0 && isDate(date) && TIME.test(time);
}

function isJson(value: string): boolean {
  try {
    JSON.parse(value);
    return !value.includes("\\u0000");
  } catch {
    return false;
  }
}

/** Whether a fixed default can be stored in a column of this type. */
export function isDefaultLiteral(type: ColumnType, value: string): boolean {
  if (value.includes("\0")) return false;
  switch (type.name) {
    case "smallint":
    case "integer":
    case "bigint":
      return isInteger(value, INTEGER_BITS[type.name]);
    case "decimal":
      return isDecimal(value, type.precision, type.scale);
    case "real":
      return isFloat(value, Math.fround);
    case "double":
      return isFloat(value, (number) => number);
    case "boolean":
      return value === "true" || value === "false";
    case "varchar":
    case "char":
      return [...value].length <= type.length;
    case "text":
      return true;
    case "enum":
      return type.values.includes(value);
    case "date":
      return isDate(value);
    case "time":
      return TIME.test(value);
    case "timestamp":
    case "timestamptz":
      return isTimestamp(value);
    case "uuid":
      return UUID.test(value);
    case "json":
      return isJson(value);
    case "binary":
      return /^([\da-f]{2})*$/i.test(value);
  }
}

/** The value a fixed default starts with. Types without an obvious one start empty. */
export function initialDefaultLiteral(type: ColumnType): string {
  switch (type.name) {
    case "smallint":
    case "integer":
    case "bigint":
    case "decimal":
    case "real":
    case "double":
      return "0";
    case "boolean":
      return "false";
    case "enum":
      return type.values[0] ?? "";
    case "json":
      return "{}";
    default:
      return "";
  }
}
