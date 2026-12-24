import {
  createColumnType,
  EMPTY_DOCUMENT,
  findTable,
  setPrimaryKey,
  updateColumn,
  updateTable,
  type ColumnTypeName,
  type SchemaDocument,
} from "@schemapilot/schema-core";
import {
  addNamedColumn,
  columnId,
  connect,
  createDesign,
  edit,
  getColumn,
  selectTable,
  withoutPrimaryKey,
} from "./design";
import { PLACEHOLDER_NAMES, type Lesson, type Task, type TaskContext, type TaskId } from "./lesson";

const PRACTICE_TABLE_ID = "books";
/** The automatic id, plus two details that the learner adds. */
const COLUMNS_IN_FIRST_TABLE = 3;

function isTableSelected({ state }: TaskContext, tableId: string): boolean {
  return state.selection.kind === "tables" && state.selection.tableIds.includes(tableId);
}

export function isNamed(name: string): boolean {
  return name.trim() !== "" && !PLACEHOLDER_NAMES.some((placeholder) => name.startsWith(placeholder));
}

/** True when a table has more named columns than it had at the start. */
export function hasNewColumn({ state, start }: TaskContext, tableId: string): boolean {
  const countNamed = (document: SchemaDocument) =>
    findTable(document, tableId)?.columns.filter((column) => isNamed(column.name)).length ?? 0;
  return countNamed(state.document) > countNamed(start);
}

function changeType(
  id: TaskId,
  name: string,
  accepted: readonly [ColumnTypeName, ...ColumnTypeName[]],
): Task {
  return {
    kind: "task",
    id,
    guides: [`type:${name}`, "view:inspector", "table:books"],
    isDone: ({ state }) => {
      const type = getColumn(state.document, "books", name)?.type.name;
      return type !== undefined && accepted.includes(type);
    },
    solve: edit((document) =>
      updateColumn(document, "books", columnId("books", name), { type: createColumnType(accepted[0]) }),
    ),
  };
}

export const databases: Lesson = {
  id: "databases",
  createStart: () => {
    const tables = createDesign({
      members: { at: { x: 0, y: 0 }, columns: { full_name: "varchar", email: "varchar" } },
      books: { at: { x: 0, y: 220 }, columns: { title: "varchar", author: "varchar" } },
      loans: { at: { x: 340, y: 100 }, columns: { borrowed_on: "date" } },
    });
    return connect(connect(tables, "members", "loans"), "books", "loans");
  },
  steps: [
    { kind: "reading", id: "whatIsDatabase" },
    { kind: "reading", id: "oneList", visual: "oneList" },
    {
      kind: "task",
      id: "openBooks",
      guides: ["table:books"],
      isDone: (context) => isTableSelected(context, "books"),
      solve: selectTable("books"),
    },
    { kind: "question", id: "whyDatabase", answer: "b" },
  ],
};

export const tables: Lesson = {
  id: "tables",
  createStart: () =>
    createDesign({ users: { at: { x: 0, y: 0 }, columns: { full_name: "varchar", email: "varchar" } } }),
  steps: [
    { kind: "reading", id: "rowsAndColumns", visual: "anatomy" },
    {
      kind: "task",
      id: "openUsers",
      guides: ["table:users"],
      isDone: (context) => isTableSelected(context, "users"),
      solve: selectTable("users"),
    },
    {
      kind: "task",
      id: "addCity",
      guides: ["add-column", "view:inspector", "table:users"],
      isDone: (context) => hasNewColumn(context, "users"),
      solve: edit((document) => addNamedColumn(document, "users", "city", "varchar")),
    },
    { kind: "question", id: "whatIsRow", answer: "a" },
  ],
};

export const firstTable: Lesson = {
  id: "first-table",
  createStart: () => EMPTY_DOCUMENT,
  steps: [
    { kind: "reading", id: "oneKindOfThing" },
    {
      kind: "task",
      id: "createTable",
      guides: ["add-table"],
      isDone: ({ state }) => state.document.tables.length > 0,
      solve: (store) => {
        edit(() => createDesign({ [PRACTICE_TABLE_ID]: { at: { x: 0, y: 0 }, columns: {} } }))(store);
        edit((document) => updateTable(document, PRACTICE_TABLE_ID, { name: "new_table" }))(store);
        selectTable(PRACTICE_TABLE_ID)(store);
        store.getState().revealTable(PRACTICE_TABLE_ID);
      },
    },
    {
      kind: "task",
      id: "nameTable",
      guides: ["table-name", "view:inspector"],
      isDone: ({ state }) => state.document.tables.some((table) => isNamed(table.name)),
      solve: edit((document) => {
        const [table] = document.tables;
        return table ? updateTable(document, table.id, { name: "books" }) : document;
      }),
    },
    {
      kind: "task",
      id: "addDetails",
      guides: ["add-column", "view:inspector"],
      isDone: ({ state }) =>
        state.document.tables.some(
          (table) => table.columns.filter((column) => isNamed(column.name)).length >= COLUMNS_IN_FIRST_TABLE,
        ),
      solve: edit((document) => {
        const [table] = document.tables;
        if (!table) return document;
        return addNamedColumn(
          addNamedColumn(document, table.id, "title", "varchar"),
          table.id,
          "author",
          "varchar",
        );
      }),
    },
    { kind: "question", id: "whichTable", answer: "c" },
  ],
};

export const dataTypes: Lesson = {
  id: "data-types",
  openTableId: "books",
  createStart: () =>
    createDesign({
      books: {
        at: { x: 0, y: 0 },
        columns: {
          title: "varchar",
          pages: "varchar",
          price: "varchar",
          in_stock: "varchar",
          published_on: "varchar",
        },
      },
    }),
  steps: [
    { kind: "reading", id: "whyTypes", visual: "types" },
    changeType("wholeNumber", "pages", ["integer", "bigint", "smallint"]),
    changeType("exactNumber", "price", ["decimal"]),
    changeType("yesOrNo", "in_stock", ["boolean"]),
    changeType("calendarDate", "published_on", ["date"]),
    { kind: "question", id: "phoneType", answer: "b" },
  ],
};

export const primaryKeys: Lesson = {
  id: "primary-keys",
  openTableId: "members",
  createStart: () => {
    const design = createDesign({
      members: {
        at: { x: 0, y: 0 },
        columns: { member_id: "bigint", full_name: "varchar", joined_on: "date" },
      },
    });
    return withoutAutomaticId(design, "members");
  },
  steps: [
    { kind: "reading", id: "sameName", visual: "sameName" },
    {
      kind: "task",
      id: "chooseKey",
      guides: ["key:member_id", "view:inspector", "table:members"],
      isDone: ({ state }) => {
        const [table] = state.document.tables;
        return table?.primaryKey.length === 1 && table.primaryKey[0] === columnId("members", "member_id");
      },
      solve: edit((document) => setPrimaryKey(document, "members", [columnId("members", "member_id")])),
    },
    {
      kind: "task",
      id: "numberRows",
      guides: ["auto-increment", "settings:member_id", "view:inspector", "table:members"],
      isDone: ({ state }) => getColumn(state.document, "members", "member_id")?.autoIncrement === true,
      solve: edit((document) =>
        updateColumn(
          setPrimaryKey(document, "members", [columnId("members", "member_id")]),
          "members",
          columnId("members", "member_id"),
          {
            autoIncrement: true,
          },
        ),
      ),
    },
    { kind: "question", id: "goodKey", answer: "c" },
  ],
};

/** Removes the key that new tables start with, because this lesson is about choosing one. */
function withoutAutomaticId(document: SchemaDocument, tableId: string): SchemaDocument {
  const unkeyed = withoutPrimaryKey(document, tableId);
  return {
    ...unkeyed,
    tables: unkeyed.tables.map((table) =>
      table.id === tableId
        ? { ...table, columns: table.columns.filter((column) => column.id.startsWith(`${tableId}.`)) }
        : table,
    ),
  };
}
