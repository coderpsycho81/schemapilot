# Development guide

## Commands

Run these in the project folder.

| Command             | Purpose                                        |
| ------------------- | ---------------------------------------------- |
| `pnpm dev`          | Start the application for development          |
| `pnpm build`        | Build for production                           |
| `pnpm start`        | Start the production build                     |
| `pnpm test`         | Run unit and database tests                    |
| `pnpm test:e2e`     | Run browser tests against the production build |
| `pnpm lint`         | Run ESLint                                     |
| `pnpm typecheck`    | Check types                                    |
| `pnpm unused`       | Find unused files, exports and dependencies    |
| `pnpm format`       | Format all files                               |
| `pnpm format:check` | Check the format without changing files        |

Before the first `pnpm test:e2e`, run `pnpm exec playwright install chromium`. Build again after changing the code,
because the browser tests use the production build.

## Repository layout

| Path                   | Contents                                                     |
| ---------------------- | ------------------------------------------------------------ |
| `apps/web`             | Next.js application                                          |
| `apps/api`             | Optional AI assistant service (Python)                       |
| `packages/schema-core` | Schema model, editing commands, validation and design checks |
| `packages/sql-engine`  | SQL generation for each database                             |
| `packages/sql-import`  | SQL reader for import and editing as SQL                     |
| `messages`             | English and Turkish interface text                           |
| `tests/e2e`            | Browser tests                                                |
| `docker`               | Container images                                             |

Packages must not import from applications, and `schema-core` depends on no other package here.

## MySQL tests

PostgreSQL and SQLite tests need no setup. The MySQL tests are skipped unless `MYSQL_URL` points to a server, for
example `mysql://root@127.0.0.1:3306`. They create and drop a database named `schemapilot_engine_test`.

## The assistant service

It needs [uv](https://docs.astral.sh/uv/), which also installs Python.

1. Copy `apps/api/.env.example` to `apps/api/.env`, set the provider to `anthropic` and add your key.
2. Start the service from `apps/api`:

   ```sh
   uv run --env-file .env uvicorn schemapilot_api.main:create_app --factory
   ```

3. Copy `apps/web/.env.example` to `apps/web/.env`, set `SCHEMAPILOT_API_URL=http://127.0.0.1:8000` and restart
   `pnpm dev`.

Its checks are `uv run pytest`, `uv run mypy`, `uv run ruff check` and `uv run ruff format --check`. The tests use no
key and send no requests.

## Common changes

- **Interface text** goes in both files in `messages`. A test fails when a key is missing in one of them.
- **A database** needs a `DialectAdapter` in `packages/sql-engine/src/dialects`, tests that run its SQL, and support in
  `packages/sql-import`.
- **A design check** goes in `packages/schema-core/src/inspection.ts`, with its texts in `messages`.
- **An assistant provider** implements `SchemaProvider` in `apps/api/src/schemapilot_api/providers`.

## Keyboard shortcuts

| Shortcut              | Action                   |
| --------------------- | ------------------------ |
| Alt+N                 | Add a table              |
| Alt+R                 | Add a relationship       |
| Ctrl+Z / Ctrl+Shift+Z | Undo / redo              |
| Delete                | Delete the selection     |
| Arrow keys            | Move the selected tables |
| Shift+drag            | Select several tables    |

On macOS, use Command instead of Ctrl and Option instead of Alt.
