import { documentSchema, formatColumnType, type Dialect, type Table } from "@schemapilot/schema-core";
import { describe, expect, it } from "vitest";
import { guessDialect, parseSql } from "../src";

const PG_DUMP = String.raw`--
-- PostgreSQL database dump
--

\restrict abc123

SET statement_timeout = 0;
SELECT pg_catalog.set_config('search_path', '', false);
CREATE EXTENSION IF NOT EXISTS citext WITH SCHEMA public;

CREATE TYPE public.order_status AS ENUM (
    'new',
    'can''t ship'
);
ALTER TYPE public.order_status OWNER TO postgres;

CREATE FUNCTION public.touch() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  NEW.updated_at := now(); RETURN NEW;
END;
$$;

CREATE TABLE public.orders (
    id bigint NOT NULL,
    customer_id integer NOT NULL,
    status public.order_status DEFAULT 'new'::public.order_status NOT NULL,
    total numeric(12,2) DEFAULT 0.00,
    note character varying(200) DEFAULT 'none'::character varying,
    tags text[] DEFAULT '{}'::text[],
    email public.citext,
    placed_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp(3) without time zone,
    CONSTRAINT orders_total_check CHECK ((total >= (0)::numeric))
);
ALTER TABLE public.orders OWNER TO postgres;
COMMENT ON TABLE public.orders IS 'One row per order';
COMMENT ON COLUMN public.orders.note IS 'Shown to the customer';

CREATE TABLE public.customers (
    id integer NOT NULL,
    "Full Name" text
);
CREATE SEQUENCE public.customers_id_seq AS integer START WITH 1;
ALTER TABLE public.orders ALTER COLUMN id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME public.orders_id_seq
    START WITH 1
);
ALTER TABLE ONLY public.customers ALTER COLUMN id SET DEFAULT nextval('public.customers_id_seq'::regclass);

COPY public.customers (id, "Full Name") FROM stdin;
1	It's; CREATE TABLE nope (id int);
\.

ALTER TABLE ONLY public.customers
    ADD CONSTRAINT customers_pkey PRIMARY KEY (id);
ALTER TABLE ONLY public.orders
    ADD CONSTRAINT orders_pkey PRIMARY KEY (id);
CREATE INDEX orders_placed_at_idx ON public.orders USING btree (placed_at DESC);
CREATE INDEX orders_tags_idx ON public.orders USING gin (tags);
CREATE UNIQUE INDEX one_open ON public.orders USING btree (customer_id) WHERE (status = 'new'::public.order_status);
ALTER TABLE ONLY public.orders
    ADD CONSTRAINT fk_customer FOREIGN KEY (customer_id) REFERENCES public.customers(id) ON DELETE CASCADE DEFERRABLE;
`;

const MYSQL_DUMP = String.raw`-- MySQL dump 10.13
/*!40101 SET @OLD_CHARACTER_SET_CLIENT=@@CHARACTER_SET_CLIENT */;
DROP TABLE IF EXISTS ${"`users`"};
CREATE TABLE ${"`users`"} (
  ${"`id`"} int(10) unsigned NOT NULL AUTO_INCREMENT,
  ${"`email`"} varchar(190) COLLATE utf8mb4_bin NOT NULL COMMENT 'It\'s unique',
  ${"`active`"} tinyint(1) NOT NULL DEFAULT '1',
  ${"`role`"} enum('admin','it''s') DEFAULT NULL,
  ${"`created_at`"} timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  ${"`score`"} decimal(6,3) DEFAULT '1.500',
  ${"`token`"} char(36) DEFAULT (uuid()),
  ${"`full`"} varchar(50) GENERATED ALWAYS AS (concat(${"`email`"},'x')) STORED,
  PRIMARY KEY (${"`id`"}),
  UNIQUE KEY ${"`users_email_key`"} (${"`email`"}),
  KEY ${"`by_date`"} (${"`created_at`"},${"`email`"}(20)),
  FULLTEXT KEY ${"`search`"} (${"`email`"}),
  CONSTRAINT ${"`users_check`"} CHECK ((${"`score`"} >= 0))
) ENGINE=InnoDB AUTO_INCREMENT=12 DEFAULT CHARSET=utf8mb4 COMMENT='People';
INSERT INTO ${"`users`"} VALUES (1,'a;b\'c');
CREATE TABLE ${"`posts`"} (
  ${"`id`"} int NOT NULL,
  ${"`user_id`"} int unsigned DEFAULT NULL
) ENGINE=InnoDB
/*!50100 PARTITION BY HASH (id) PARTITIONS 4 */;
ALTER TABLE ${"`posts`"} ADD PRIMARY KEY (${"`id`"}), ADD KEY ${"`posts_user_id_idx`"} (${"`user_id`"});
ALTER TABLE ${"`posts`"} MODIFY ${"`id`"} int NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=5;
ALTER TABLE ${"`posts`"} ADD CONSTRAINT ${"`posts_user_id_fkey`"} FOREIGN KEY (${"`user_id`"}) REFERENCES ${"`users`"} (${"`id`"}) ON DELETE SET NULL;
DELIMITER ;;
CREATE TRIGGER t BEFORE INSERT ON users FOR EACH ROW BEGIN SET NEW.score = 1; END ;;
DELIMITER ;
`;

const SQLITE_SCHEMA = `
PRAGMA foreign_keys = ON;
CREATE TABLE authors (id INTEGER PRIMARY KEY, name VARCHAR(80) NOT NULL COLLATE NOCASE, key TEXT);
-- What people read
-- and lend
CREATE TABLE IF NOT EXISTS [books] (
  isbn TEXT PRIMARY KEY, -- trailing remark
  -- Who wrote it
  author INTEGER REFERENCES authors ON DELETE CASCADE DEFERRABLE INITIALLY DEFERRED,
  added DATETIME DEFAULT (datetime('now')),
  seen TEXT DEFAULT CURRENT_TIMESTAMP,
  is_lent INTEGER NOT NULL DEFAULT 0 CHECK (is_lent IN (0, 1)),
  anything
) WITHOUT ROWID;
CREATE UNIQUE INDEX one ON books (author) WHERE is_lent;
CREATE TRIGGER touch AFTER UPDATE ON books BEGIN
  UPDATE books SET seen = CASE WHEN 1 THEN 2 ELSE 3 END; SELECT 1;
END;
CREATE INDEX books_author_idx ON books (author);
`;

function read(sql: string, dialect: Dialect) {
  const { document, reports } = parseSql(sql, dialect);
  expect(documentSchema.safeParse(document).error).toBeUndefined();
  const table = (name: string): Table => {
    const found = document.tables.find((candidate) => candidate.name === name);
    if (!found) throw new Error(`No table ${name}`);
    return found;
  };
  const column = (tableName: string, name: string) => {
    const found = table(tableName).columns.find((candidate) => candidate.name === name);
    if (!found) throw new Error(`No column ${tableName}.${name}`);
    return found;
  };
  return {
    document,
    table,
    column,
    reports: reports.map(({ code, text }) => `${code}: ${text}`),
    syntaxErrors: reports.filter(({ code }) => code === "syntax"),
  };
}

describe("a PostgreSQL dump", () => {
  const { document, table, column, reports, syntaxErrors } = read(PG_DUMP, "postgresql");

  it("gives its tables, keys and relationships", () => {
    expect(syntaxErrors).toEqual([]);
    expect(document.tables.map(({ name }) => name)).toEqual(["orders", "customers"]);
    expect(column("orders", "id")).toMatchObject({ autoIncrement: true, type: { name: "bigint" } });
    expect(column("customers", "id")).toMatchObject({ autoIncrement: true, default: null });
    expect(column("customers", "Full Name").nullable).toBe(true);
    expect(table("orders").foreignKeys).toMatchObject([
      { targetTableId: table("customers").id, onDelete: "cascade", onUpdate: "noAction" },
    ]);
    expect(table("orders").description).toBe("One row per order");
    expect(column("orders", "note").description).toBe("Shown to the customer");
  });

  it("gives types and defaults, and keeps exact types", () => {
    expect(column("orders", "status")).toMatchObject({
      type: { name: "enum", values: ["new", "can't ship"] },
      default: { kind: "literal", value: "new" },
    });
    expect(column("orders", "total").default).toEqual({ kind: "literal", value: "0.00" });
    expect(column("orders", "note").default).toEqual({ kind: "literal", value: "none" });
    expect(column("orders", "placed_at").default).toEqual({ kind: "now" });
    expect(column("orders", "tags").nativeTypes).toEqual({ postgresql: "text[]" });
    expect(column("orders", "updated_at").nativeTypes.postgresql).toBe("timestamp(3) without time zone");
    expect(table("orders").checks.map(({ expression }) => expression)).toEqual(["total >= (0)::numeric"]);
  });

  it("lists everything it does not keep", () => {
    expect(table("orders").indexes).toHaveLength(1);
    expect(table("orders").uniques).toEqual([]);
    for (const text of [
      "\\restrict",
      "SET STATEMENT_TIMEOUT",
      "CREATE EXTENSION",
      "CREATE FUNCTION",
      "COPY PUBLIC",
    ]) {
      expect(reports).toContain(`statementSkipped: ${text}`);
    }
    expect(reports.join("\n")).toMatch(/USING gin/);
    expect(reports.join("\n")).toMatch(/WHERE \(status/);
    expect(reports).toContain("detailSkipped: DEFERRABLE");
    expect(reports).toContain("detailSkipped: GENERATED ALWAYS AS IDENTITY");
    expect(reports).toContain("detailSkipped: placed_at DESC");
    expect(reports).toContain("nameReplaced: fk_customer");
  });
});

describe("a MySQL dump", () => {
  const { document, table, column, reports, syntaxErrors } = read(MYSQL_DUMP, "mysql");

  it("gives its tables, including later changes to them", () => {
    expect(syntaxErrors).toEqual([]);
    expect(document.tables.map(({ name }) => name)).toEqual(["users", "posts"]);
    expect(column("users", "id")).toMatchObject({
      autoIncrement: true,
      nativeTypes: { mysql: "int(10) unsigned" },
    });
    expect(column("users", "email").description).toBe("It's unique");
    expect(column("users", "active")).toMatchObject({
      type: { name: "boolean" },
      default: { kind: "literal", value: "true" },
    });
    expect(column("users", "role")).toMatchObject({
      type: { name: "enum", values: ["admin", "it's"] },
      default: null,
    });
    expect(column("users", "score").default).toEqual({ kind: "literal", value: "1.500" });
    expect(column("users", "token")).toMatchObject({ type: { name: "uuid" }, default: { kind: "uuid" } });
    expect(table("users")).toMatchObject({ description: "People", checks: [{ expression: "score >= 0" }] });
    expect(column("posts", "id").autoIncrement).toBe(true);
    expect(table("posts").foreignKeys).toMatchObject([{ onDelete: "setNull" }]);
  });

  it("lists everything it does not keep", () => {
    const all = reports.join("\n");
    expect(all).toContain("COLLATE utf8mb4_bin");
    expect(all).toContain("ON UPDATE CURRENT_TIMESTAMP");
    expect(all).toContain("GENERATED ALWAYS AS (concat(`email`,'x')) STORED");
    expect(all).toContain("FULLTEXT KEY `search`");
    expect(all).toContain("`email`(20)");
    expect(all).toContain("PARTITION BY HASH");
    expect(all).toContain("DEFAULT CHARSET=utf8mb4");
    expect(all).toContain("statementSkipped: CREATE TRIGGER");
    expect(all).toContain("nameReplaced: by_date");
    expect(all).not.toContain("InnoDB");
  });
});

describe("a SQLite schema", () => {
  const { table, column, reports, syntaxErrors } = read(SQLITE_SCHEMA, "sqlite");

  it("gives its tables", () => {
    expect(syntaxErrors).toEqual([]);
    expect(column("authors", "id").autoIncrement).toBe(true);
    expect(column("authors", "name")).toMatchObject({
      type: { name: "varchar", length: 80 },
      nativeTypes: { sqlite: "VARCHAR(80)" },
    });
    expect(table("books").description).toBe("What people read and lend");
    expect(column("books", "author").description).toBe("Who wrote it");
    expect(column("books", "isbn").nullable).toBe(false);
    expect(column("books", "added").default).toEqual({ kind: "expression", sql: "datetime('now')" });
    expect(column("books", "seen")).toMatchObject({ type: { name: "timestamp" }, default: { kind: "now" } });
    expect(column("books", "is_lent")).toMatchObject({
      type: { name: "boolean" },
      default: { kind: "literal", value: "false" },
    });
    expect(table("books").foreignKeys).toMatchObject([
      { targetTableId: table("authors").id, columns: [{ targetColumnId: column("authors", "id").id }] },
    ]);
    expect(table("books").indexes).toHaveLength(1);
  });

  it("lists everything it does not keep", () => {
    expect(reports).toContain("detailSkipped: COLLATE NOCASE");
    expect(reports).toContain("detailSkipped: DEFERRABLE INITIALLY DEFERRED");
    expect(reports).toContain("detailSkipped: WITHOUT ROWID");
    expect(reports).toContain("detailSkipped: CREATE UNIQUE INDEX one ON books (author) WHERE is_lent");
    expect(reports).toContain("statementSkipped: CREATE TRIGGER");
  });
});

describe("mistakes in the SQL", () => {
  it.each([
    ["CREATE TABLE a (id int,);", 1, ","],
    ["CREATE TABLE a (id int)\nCREATE TABLE b (id int);", 2, "CREATE"],
    ["CREATE TABLE a (\n  id int NOTNULL\n);", 2, "NOTNULL"],
    ["CRATE TABLE a (id int);", 1, "CRATE"],
    ["CREATE TABLE a (\n  b text DEFAULT 'x\n);", 2, "'"],
    ["CREATE TABLE a (id int", 1, "int"],
    ["CREATE TABLE a (id int) PRIMARY;", 1, "PRIMARY"],
  ])("are reported for %j", (sql, line, text) => {
    const { document, syntaxErrors } = read(sql, "postgresql");
    expect(syntaxErrors).toMatchObject([{ line, text }]);
    expect(document.tables).toEqual([]);
  });

  it("do not affect the statements around them", () => {
    const { document } = read(
      "CREATE TABLE a (id int); CREATE TABLE b (,); CREATE TABLE c (id int);",
      "sqlite",
    );
    expect(document.tables.map(({ name }) => name)).toEqual(["a", "c"]);
  });

  it("include types that no column uses, or that get another name", () => {
    const types = "CREATE TYPE mood AS ENUM ('ok'); CREATE TYPE size AS ENUM ('s');";
    expect(read(`${types} CREATE TABLE a (b mood);`, "postgresql").reports).toEqual([
      "nameReplaced: mood",
      "detailSkipped: CREATE TYPE size",
    ]);
  });

  it("include keys that point nowhere", () => {
    const sql = "CREATE TABLE a (b int REFERENCES nowhere (id), c int REFERENCES a (d), UNIQUE (e));";
    expect(read(sql, "postgresql").reports).toEqual([
      "columnUnknown: e",
      "tableUnknown: nowhere",
      "columnUnknown: d",
    ]);
  });
});

describe("types", () => {
  it.each<[Dialect, string, string, string | undefined]>([
    ["postgresql", "int4", "integer", undefined],
    ["postgresql", "json", "json", "json"],
    ["postgresql", "numeric", "decimal(38,10)", "numeric"],
    ["postgresql", "varchar", "text", "varchar"],
    ["postgresql", "geometry(4326)", "text", "geometry(4326)"],
    ["mysql", "int(11)", "integer", undefined],
    ["mysql", "bigint unsigned", "bigint", "bigint unsigned"],
    ["mysql", "datetime(6)", "timestamp", "datetime(6)"],
    ["mysql", "longtext", "text", "longtext"],
    ["mysql", "varchar(20) character set latin1", "varchar(20)", undefined],
    ["sqlite", "INT", "integer", "INT"],
    ["sqlite", "UNSIGNED BIG INT", "bigint", "UNSIGNED BIG INT"],
  ])("%s %s becomes %s", (dialect, sql, expected, native) => {
    const type = read(`CREATE TABLE a (b ${sql})`, dialect).column("a", "b");
    expect(formatColumnType(type.type)).toBe(expected);
    expect(type.nativeTypes[dialect]).toBe(native);
  });
});

it.each<[string, Dialect | null]>([
  [PG_DUMP, "postgresql"],
  [MYSQL_DUMP, "mysql"],
  [SQLITE_SCHEMA, "sqlite"],
  ["CREATE TABLE a (id int);", null],
])("guesses the database", (sql, dialect) => expect(guessDialect(sql)).toBe(dialect));

it("reads long lines and deep brackets in reasonable time", () => {
  const size = 50_000;
  const rows = `INSERT INTO a VALUES ${"(1,'x'),".repeat(size)}(2,'y');`;
  const rule = `CREATE TABLE a (b INT CHECK (${"(".repeat(size)}b > 0${")".repeat(size)}));`;
  const start = performance.now();
  const { document } = parseSql(rows + rule, "mysql");
  expect(performance.now() - start).toBeLessThan(2000);
  expect(document.tables[0]?.checks[0]?.expression).toBe("b > 0");
});
