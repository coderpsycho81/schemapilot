import {
  findTable,
  foreignKeyOf,
  formatColumnType,
  type Position,
  type SchemaDocument,
  type Table,
} from "@schemapilot/schema-core";
import {
  COLUMN_ROW_HEIGHT,
  TABLE_HEADER_HEIGHT,
  TABLE_WIDTH,
  tableHeight,
} from "@/features/editor/canvas/geometry";
import { laneOffset, routeRelationship } from "@/features/editor/canvas/relationship-route";

export const DIAGRAM_FONT = "IBM Plex Mono";
export const DIAGRAM_COLORS = [
  "background",
  "foreground",
  "muted-foreground",
  "border",
  "route",
  "key",
] as const;
export type DiagramPalette = Record<(typeof DIAGRAM_COLORS)[number], string>;

/** Leaves room for lines that loop around the outermost tables. */
const MARGIN = 60;
const PADDING = 12;
const KEY_WIDTH = 24;
const HEADER_FONT_SIZE = 13;
const FONT_SIZE = 12;
const KEY_FONT_SIZE = 9;
/** Every character of the font is this wide, relative to its size. */
const CHARACTER_WIDTH = 0.6;
const MAX_TYPE_WIDTH = 112;
/** Places text so that it looks centered on its line, which tools support better than a baseline setting. */
const BASELINE_SHIFT = 0.35;
const XML_ENTITIES: Readonly<Record<string, string>> = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
};

export interface Diagram {
  svg: string;
  width: number;
  height: number;
}

function escapeXml(text: string): string {
  return text
    .replace(/[\p{Cc}\p{Cs}\uFFFE\uFFFF]/gu, " ")
    .replace(/[&<>"]/g, (character) => XML_ENTITIES[character] ?? character);
}

function fit(text: string, width: number, fontSize: number): string {
  const characters = [...text];
  const count = Math.floor(width / (fontSize * CHARACTER_WIDTH));
  return characters.length <= count ? text : `${characters.slice(0, count - 1).join("")}…`;
}

function widthOf(text: string, fontSize: number): number {
  return [...text].length * fontSize * CHARACTER_WIDTH;
}

function drawText(
  text: string,
  { x, y }: Position,
  { size, color, attributes = "" }: { size: number; color: string; attributes?: string },
): string {
  const baseline = Math.round((y + size * BASELINE_SHIFT) * 100) / 100;
  return `<text x="${x}" y="${baseline}" font-size="${size}" fill="${color}"${attributes}>${escapeXml(text)}</text>`;
}

function drawTable(table: Table, { x, y }: Position, palette: DiagramPalette): string {
  const right = x + TABLE_WIDTH - PADDING;
  const rows = table.columns.map((column, index) => {
    const center = y + TABLE_HEADER_HEIGHT + COLUMN_ROW_HEIGHT * (index + 0.5);
    const type = fit(formatColumnType(column.type) + (column.nullable ? "?" : ""), MAX_TYPE_WIDTH, FONT_SIZE);
    const nameX = x + PADDING + KEY_WIDTH;
    const nameWidth = right - nameX - widthOf(type, FONT_SIZE) - FONT_SIZE / 2;
    const key = table.primaryKey.includes(column.id) ? "PK" : foreignKeyOf(table, column.id) ? "FK" : null;
    return [
      key &&
        drawText(
          key,
          { x: x + PADDING, y: center },
          {
            size: KEY_FONT_SIZE,
            color: key === "PK" ? palette.key : palette["muted-foreground"],
            attributes: ' font-weight="500"',
          },
        ),
      drawText(
        fit(column.name, nameWidth, FONT_SIZE),
        { x: nameX, y: center },
        {
          size: FONT_SIZE,
          color: palette.foreground,
        },
      ),
      drawText(
        type,
        { x: right, y: center },
        {
          size: FONT_SIZE,
          color: palette["muted-foreground"],
          attributes: ' text-anchor="end"',
        },
      ),
    ].join("");
  });
  const headerLine = y + TABLE_HEADER_HEIGHT;
  return [
    "<g>",
    `<rect x="${x}" y="${y}" width="${TABLE_WIDTH}" height="${tableHeight(table)}" rx="8" fill="${palette.background}" stroke="${palette.border}"/>`,
    `<path d="M${x} ${headerLine}H${x + TABLE_WIDTH}" stroke="${palette.border}"/>`,
    drawText(
      fit(table.name, TABLE_WIDTH - PADDING * 2, HEADER_FONT_SIZE),
      { x: x + PADDING, y: y + TABLE_HEADER_HEIGHT / 2 },
      { size: HEADER_FONT_SIZE, color: palette.foreground, attributes: ' font-weight="500"' },
    ),
    ...rows,
    "</g>",
  ].join("");
}

function drawRelationships(document: SchemaDocument, stroke: string): string {
  const positionOf = (table: Table) => document.layout[table.id] ?? { x: 0, y: 0 };
  return document.tables
    .flatMap((child) => child.foreignKeys.map((key) => ({ child, key })))
    .map(({ child, key }, index) => {
      const parent = findTable(document, key.targetTableId);
      const route =
        parent &&
        routeRelationship(
          { table: parent, position: positionOf(parent) },
          { table: child, position: positionOf(child) },
          key,
          laneOffset(index),
        );
      return route
        ? `<path d="${route.line}${route.ends}" fill="none" stroke="${stroke}" stroke-width="1.5"/>`
        : "";
    })
    .join("");
}

/** Draws the design as a standalone picture, independent of what the canvas currently shows. */
export function drawDiagram(
  document: SchemaDocument,
  title: string,
  palette: DiagramPalette,
  style = "",
): Diagram {
  const boxes = document.tables.map((table) => {
    const { x, y } = document.layout[table.id] ?? { x: 0, y: 0 };
    return { x, y, right: x + TABLE_WIDTH, bottom: y + tableHeight(table) };
  });
  const left = Math.min(...boxes.map(({ x }) => x)) - MARGIN;
  const top = Math.min(...boxes.map(({ y }) => y)) - MARGIN;
  const width = Math.max(...boxes.map(({ right }) => right)) + MARGIN - left;
  const height = Math.max(...boxes.map(({ bottom }) => bottom)) + MARGIN - top;
  const fontFamily = `'${DIAGRAM_FONT}', ui-monospace, Menlo, Consolas, monospace`;

  const svg = [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="${left} ${top} ${width} ${height}" font-family="${fontFamily}">`,
    `<title>${escapeXml(title)}</title>`,
    style && `<style>${style}</style>`,
    `<rect x="${left}" y="${top}" width="${width}" height="${height}" fill="${palette.background}"/>`,
    drawRelationships(document, palette.route),
    ...document.tables.map((table) => drawTable(table, document.layout[table.id] ?? { x: 0, y: 0 }, palette)),
    "</svg>",
  ].join("\n");
  return { svg, width, height };
}
