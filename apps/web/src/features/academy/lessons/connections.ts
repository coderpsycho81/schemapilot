import {
  EMPTY_DOCUMENT,
  findTable,
  saveColumnSet,
  setColumnUnique,
  isUnique,
  updateColumn,
  updateForeignKey,
  type Cardinality,
  type SchemaDocument,
} from "@schemapilot/schema-core";
import { hasNewColumn, isNamed } from "./basics";
import {
  addNamedColumn,
  columnId,
  connect,
  createDesign,
  edit,
  getColumn,
  isConnected,
  selectConnection,
} from "./design";
import type { Lesson, Task, TaskContext, TaskId } from "./lesson";

const PROJECT_TABLES = 3;
const PROJECT_RELATIONSHIPS = 2;
/** The key and at least one detail. */
const PROJECT_COLUMNS = 2;

function connectTask(id: TaskId, parent: string, child: string, cardinality: Cardinality): Task {
  return {
    kind: "task",
    id,
    guides: ["add-relationship", "view:tables"],
    isDone: ({ state }) => isConnected(state.document, parent, child, cardinality),
    solve: (store) => {
      edit((document) => connect(document, parent, child, cardinality))(store);
      selectConnection(parent, child)(store);
    },
  };
}

function customerKey(document: SchemaDocument) {
  return findTable(document, "orders")?.foreignKeys.find((key) => key.targetTableId === "customers");
}

export const foreignKeys: Lesson = {
  id: "foreign-keys",
  createStart: () =>
    createDesign({
      customers: { at: { x: 0, y: 0 }, columns: { full_name: "varchar" } },
      orders: { at: { x: 340, y: 40 }, columns: { ordered_on: "date" } },
    }),
  steps: [
    { kind: "reading", id: "linkedRows", visual: "linkedRows" },
    connectTask("connectOrders", "customers", "orders", "oneToMany"),
    {
      kind: "task",
      id: "chooseDeletion",
      guides: ["onDelete", "view:inspector"],
      isDone: ({ state }) => customerKey(state.document)?.onDelete === "cascade",
      solve: edit((document) => {
        const key = customerKey(document);
        return key ? updateForeignKey(document, "orders", key.id, { onDelete: "cascade" }) : document;
      }),
    },
    { kind: "question", id: "whereKey", answer: "b" },
  ],
};

export const relationships: Lesson = {
  id: "relationships",
  createStart: () =>
    createDesign({
      users: { at: { x: 0, y: 0 }, columns: { email: "varchar" } },
      profiles: { at: { x: 340, y: 0 }, columns: { biography: "text" } },
      posts: { at: { x: 0, y: 220 }, columns: { title: "varchar" } },
      tags: { at: { x: 340, y: 220 }, columns: { label: "varchar" } },
    }),
  steps: [
    { kind: "reading", id: "threeKinds", visual: "cardinality" },
    connectTask("oneToOne", "users", "profiles", "oneToOne"),
    connectTask("oneToMany", "users", "posts", "oneToMany"),
    connectTask("manyToMany", "posts", "tags", "manyToMany"),
    { kind: "question", id: "studentsCourses", answer: "c" },
  ],
};

export const sql: Lesson = {
  id: "sql",
  showsSql: true,
  openTableId: "customers",
  createStart: () => createDesign({ customers: { at: { x: 0, y: 0 }, columns: { full_name: "varchar" } } }),
  steps: [
    { kind: "reading", id: "whatIsSql", visual: "sqlLines", guides: ["view:sql"] },
    {
      kind: "task",
      id: "watchSql",
      guides: ["add-column", "view:inspector", "table:customers"],
      isDone: (context) => hasNewColumn(context, "customers"),
      solve: edit((document) => addNamedColumn(document, "customers", "email", "varchar")),
    },
    {
      kind: "task",
      id: "switchDatabase",
      guides: ["sql-dialect", "view:sql"],
      isDone: ({ state }) => state.dialect !== "postgresql",
      solve: (store) => store.getState().setDialect("mysql"),
    },
    { kind: "question", id: "createTable", answer: "a" },
  ],
};

export const constraints: Lesson = {
  id: "constraints",
  openTableId: "members",
  features: ["indexes"],
  createStart: () =>
    updateColumn(
      createDesign({ members: { at: { x: 0, y: 0 }, columns: { email: "varchar", last_name: "varchar" } } }),
      "members",
      columnId("members", "email"),
      { nullable: true },
    ),
  steps: [
    { kind: "reading", id: "rulesForData" },
    {
      kind: "task",
      id: "requireEmail",
      guides: ["nullable", "settings:email", "view:inspector", "table:members"],
      isDone: ({ state }) => getColumn(state.document, "members", "email")?.nullable === false,
      solve: edit((document) =>
        updateColumn(document, "members", columnId("members", "email"), { nullable: false }),
      ),
    },
    {
      kind: "task",
      id: "uniqueEmail",
      guides: ["unique", "settings:email", "view:inspector", "table:members"],
      isDone: ({ state }) => {
        const table = findTable(state.document, "members");
        return table !== undefined && isUnique(table, [columnId("members", "email")]);
      },
      solve: edit((document) => setColumnUnique(document, "members", columnId("members", "email"), true)),
    },
    { kind: "reading", id: "fasterSearch", visual: "index" },
    {
      kind: "task",
      id: "addIndex",
      guides: ["add-indexes", "view:inspector", "table:members"],
      isDone: ({ state }) =>
        findTable(state.document, "members")?.indexes.some(
          (index) => index.columnIds[0] === columnId("members", "last_name"),
        ) ?? false,
      solve: edit((document) =>
        saveColumnSet(document, "members", "indexes", {
          id: "members-last-name",
          columnIds: [columnId("members", "last_name")],
        }),
      ),
    },
    { kind: "question", id: "whenIndex", answer: "a" },
  ],
};

const PROJECT_GOALS: Task["goals"] = [
  { id: "tables", isDone: ({ state }) => state.document.tables.length >= PROJECT_TABLES },
  {
    id: "names",
    isDone: ({ state: { document } }) =>
      document.tables.length > 0 &&
      document.tables.every((table) => [table, ...table.columns].every(({ name }) => isNamed(name))),
  },
  {
    id: "keys",
    isDone: ({ state: { document } }) =>
      document.tables.length > 0 && document.tables.every((table) => table.primaryKey.length > 0),
  },
  {
    id: "columns",
    isDone: ({ state: { document } }) =>
      document.tables.length > 0 && document.tables.every((table) => table.columns.length >= PROJECT_COLUMNS),
  },
  {
    id: "relationships",
    isDone: ({ state: { document } }) =>
      document.tables.flatMap((table) => table.foreignKeys).length >= PROJECT_RELATIONSHIPS,
  },
  { id: "noProblems", isDone: ({ state }) => state.document.tables.length > 0 && state.issues.length === 0 },
];

/** A gym: members book classes, and each class has a trainer. */
function createSampleProject(): SchemaDocument {
  const design = createDesign({
    members: { at: { x: 0, y: 0 }, columns: { full_name: "varchar", email: "varchar" } },
    trainers: { at: { x: 0, y: 220 }, columns: { full_name: "varchar" } },
    classes: { at: { x: 340, y: 180 }, columns: { title: "varchar", starts_at: "timestamp" } },
    bookings: { at: { x: 680, y: 60 }, columns: { booked_at: "timestamp" } },
  });
  return connect(
    connect(connect(design, "trainers", "classes"), "members", "bookings"),
    "classes",
    "bookings",
  );
}

export const project: Lesson = {
  id: "project",
  isProject: true,
  createStart: () => EMPTY_DOCUMENT,
  steps: [
    { kind: "reading", id: "planProject" },
    {
      kind: "task",
      id: "buildProject",
      guides: [],
      goals: PROJECT_GOALS,
      isDone: (context: TaskContext) => PROJECT_GOALS.every((goal) => goal.isDone(context)),
      solve: (store) => {
        edit(createSampleProject)(store);
        store.getState().revealTable("classes");
      },
    },
  ],
};
