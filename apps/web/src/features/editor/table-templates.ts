import {
  addColumn,
  addTable,
  createId,
  setColumnUnique,
  updateColumn,
  type Column,
  type ColumnType,
  type Position,
  type SchemaDocument,
} from "@schemapilot/schema-core";

type TemplateColumn = [
  name: string,
  type: ColumnType,
  settings?: Partial<Pick<Column, "nullable" | "default">>,
];

interface TableTemplate {
  columns: TemplateColumn[];
  unique?: string;
}

const NAME: ColumnType = { name: "varchar", length: 255 };
const TEXT: ColumnType = { name: "text" };
const PRICE: ColumnType = { name: "decimal", precision: 10, scale: 2 };
const CREATED_AT: TemplateColumn = ["created_at", { name: "timestamp" }, { default: { kind: "now" } }];

/** Common tables, listed by the name they get. Each also has the usual `id` key. */
const TABLE_TEMPLATES = {
  users: { columns: [["email", NAME], ["full_name", NAME], CREATED_AT], unique: "email" },
  products: {
    columns: [
      ["name", NAME],
      ["description", TEXT, { nullable: true }],
      ["price", PRICE],
      ["in_stock", { name: "boolean" }, { default: { kind: "literal", value: "true" } }],
    ],
  },
  categories: { columns: [["name", NAME]], unique: "name" },
  orders: { columns: [["status", { name: "varchar", length: 32 }], ["total", PRICE], CREATED_AT] },
  posts: {
    columns: [
      ["title", NAME],
      ["body", TEXT],
      ["published_at", { name: "timestamp" }, { nullable: true }],
    ],
  },
  events: {
    columns: [
      ["title", NAME],
      ["location", NAME, { nullable: true }],
      ["starts_at", { name: "timestamp" }],
      ["ends_at", { name: "timestamp" }, { nullable: true }],
    ],
  },
} satisfies Record<string, TableTemplate>;

export type TableTemplateName = keyof typeof TABLE_TEMPLATES;
export const TABLE_TEMPLATE_NAMES = Object.keys(TABLE_TEMPLATES) as TableTemplateName[];

export function addTableFromTemplate(
  document: SchemaDocument,
  name: TableTemplateName,
  { id, position }: { id: string; position: Position },
): SchemaDocument {
  const template: TableTemplate = TABLE_TEMPLATES[name];
  return template.columns.reduce(
    (current, [columnName, type, settings]) => {
      const columnId = createId();
      const added = addColumn(current, id, { id: columnId, name: columnName });
      const updated = updateColumn(added, id, columnId, { type, ...settings });
      return columnName === template.unique ? setColumnUnique(updated, id, columnId, true) : updated;
    },
    addTable(document, { id, name, position }),
  );
}
