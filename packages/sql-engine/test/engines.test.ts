import { PGlite } from "@electric-sql/pglite";
import { updateColumn, type Dialect, type SchemaDocument } from "@schemapilot/schema-core";
import * as fc from "fast-check";
import { createConnection, type Connection } from "mysql2/promise";
import { DatabaseSync } from "node:sqlite";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { generateSql } from "../src";
import { addColumn, createShop, randomSchema, relate, withTables } from "./schemas";

const MYSQL_URL = process.env.MYSQL_URL;
const RANDOM_RUNS = 100;
const TIMEOUT_MS = 60_000;

interface Engine {
  dialect: Dialect;
  isAvailable: boolean;
  open: () => Promise<void>;
  /** Leaves an empty database. */
  reset: () => Promise<void>;
  run: (sql: string) => Promise<unknown>;
  close: () => Promise<void>;
}

function postgresqlEngine(): Engine {
  let database: PGlite;
  return {
    dialect: "postgresql",
    isAvailable: true,
    open: async () => void (database = await PGlite.create()),
    reset: async () => void (await database.exec("DROP SCHEMA public CASCADE; CREATE SCHEMA public;")),
    run: (sql) => database.exec(sql),
    close: () => database.close(),
  };
}

function sqliteEngine(): Engine {
  let database = new DatabaseSync(":memory:");
  return {
    dialect: "sqlite",
    isAvailable: true,
    open: () => Promise.resolve(),
    reset: () => {
      database.close();
      database = new DatabaseSync(":memory:", { enableForeignKeyConstraints: false });
      return Promise.resolve();
    },
    run: async (sql) => {
      await Promise.resolve();
      database.exec(sql);
    },
    close: () => Promise.resolve(database.close()),
  };
}

/** Uses a database of its own on the server, so nothing else there is touched. */
function mysqlEngine(): Engine {
  const name = "schemapilot_engine_test";
  let connection: Connection;
  return {
    dialect: "mysql",
    isAvailable: MYSQL_URL !== undefined,
    open: async () =>
      void (connection = await createConnection({ uri: MYSQL_URL ?? "", multipleStatements: true })),
    reset: async () =>
      void (await connection.query(`DROP DATABASE IF EXISTS ${name}; CREATE DATABASE ${name}; USE ${name};`)),
    run: (sql) => connection.query(sql),
    close: async () => {
      await connection.query(`DROP DATABASE IF EXISTS ${name}`);
      await connection.end();
    },
  };
}

function sqlFor(document: SchemaDocument, dialect: Dialect): string {
  const result = generateSql(document, dialect);
  if (result.status === "blocked") throw new Error(JSON.stringify(result.issues));
  return result.sql;
}

describe.each([postgresqlEngine(), sqliteEngine(), mysqlEngine()])("$dialect runs", (engine) => {
  const { dialect, reset, run } = engine;
  describe.skipIf(!engine.isAvailable)("the generated SQL", () => {
    beforeAll(engine.open, TIMEOUT_MS);
    afterAll(engine.close);

    it("for a shop, and enforces its rules", async () => {
      await reset();
      await run(sqlFor(createShop(), dialect));
      const order = dialect === "mysql" ? "`order`" : '"order"';

      await run("INSERT INTO customers (email, first_name, last_name) VALUES ('a@b.c', 'A', 'B')");
      await run(`INSERT INTO ${order} (customer_id) VALUES (1)`);
      await run("INSERT INTO products (price) VALUES (9.5)");
      await run("INSERT INTO tags (id) VALUES (7)");
      await run("INSERT INTO product_tags (product_id, tag_id) VALUES (1, 7)");

      const rejected = [
        "INSERT INTO customers (email, first_name, last_name) VALUES ('a@b.c', 'C', 'D')",
        `INSERT INTO ${order} (customer_id) VALUES (99)`,
        `INSERT INTO ${order} (customer_id, status) VALUES (1, 'lost')`,
        "INSERT INTO products (price) VALUES (-1)",
        "INSERT INTO products (price) VALUES (NULL)",
        "INSERT INTO product_tags (product_id, tag_id) VALUES (1, 7)",
      ];
      for (const sql of rejected) await expect(run(sql), sql).rejects.toThrow();
    });

    it("for tables that refer to each other and share an enum", async () => {
      let document = relate(relate(withTables("teams", "people"), "teams", "people"), "people", "teams");
      document = addColumn(document, "teams", "kind", { type: { name: "enum", values: ["a", "b"] } });
      await reset();
      await run(sqlFor(document, dialect));
    });

    it("for exact types, which foreign keys follow", async () => {
      const document = relate(withTables("users", "posts"), "users", "posts");
      const id = document.tables[0]?.columns[0]?.id ?? "";
      const nativeTypes = { postgresql: "integer", mysql: "bigint unsigned", sqlite: "integer" };
      const exact = updateColumn(document, "users", id, { nativeTypes });
      await reset();
      await run(sqlFor(exact, dialect));
      expect(sqlFor(exact, dialect)).toContain(`user_id ${nativeTypes[dialect]} NOT NULL`);
    });

    it(
      "for schemas built by random edits",
      async () => {
        let executed = 0;
        await fc.assert(
          fc.asyncProperty(randomSchema, async (document) => {
            const result = generateSql(document, dialect);
            if (result.status === "blocked") return;
            await reset();
            await run(result.sql);
            executed += 1;
          }),
          { numRuns: RANDOM_RUNS },
        );
        expect(executed).toBeGreaterThan(RANDOM_RUNS / 4);
      },
      TIMEOUT_MS,
    );
  });
});
