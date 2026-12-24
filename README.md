<div align="center">

# SchemaPilot

**Design databases visually, learn how they work, and get SQL you can use.**

[![License: MIT](https://img.shields.io/badge/license-MIT-6d7cff)](LICENSE)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-13%2B-4169e1?logo=postgresql&logoColor=white)
![MySQL](https://img.shields.io/badge/MySQL-8.0.16%2B-4479a1?logo=mysql&logoColor=white)
![SQLite](https://img.shields.io/badge/SQLite-3.23%2B-0f80cc?logo=sqlite&logoColor=white)

### [Try it online](https://schemapilot-one.vercel.app)

**English** · [Türkçe](README.tr.md)

</div>

![The editor with an online store: tables and their relationships, the settings of one table and the generated SQL](docs/images/editor.png)

SchemaPilot is a free, open-source workspace for database design. Draw tables, connect them, and watch the SQL appear.
It runs in the browser, needs no account, and speaks English and Turkish.

## Contents

- [Why SchemaPilot](#why-schemapilot)
- [Features](#features)
- [Getting started](#getting-started)
- [Supported databases](#supported-databases)
- [Keyboard shortcuts](#keyboard-shortcuts)
- [Optional AI assistant](#optional-ai-assistant)
- [Configuration](#configuration)
- [Technology](#technology)
- [Privacy and security](#privacy-and-security)
- [Known limitations](#known-limitations)
- [Roadmap](#roadmap)
- [Contributing](#contributing)

## Why SchemaPilot

Database tools usually expect you to know databases already. SchemaPilot is made for two groups, in one editor:

- **Beginners** get lessons, plain explanations and a simple mode that shows only what matters.
- **Developers** get a fast editor, SQL for three databases, import of existing schemas and full control.

## Features

### Visual editor

- Create tables by hand or from six templates: users, products, categories, orders, posts and events.
- Set types, primary keys, unique values, NULL, default values, CHECK rules, indexes and descriptions.
- Connect tables one to one, one to many or many to many. SchemaPilot adds the foreign keys and the linking table.
- Arrange everything automatically, search tables, and move several at once.
- Undo and redo up to 100 steps. Projects save themselves in your browser.

### SQL, always up to date

- See the SQL for PostgreSQL, MySQL or SQLite while you design, then copy or download it.
- Switch databases at any time. Each one gets its own correct SQL, not just replaced keywords.
- **Edit as SQL:** change the script, review the differences, and apply them to the diagram.

### SchemaPilot Academy

![A lesson that shows how orders point at customers](docs/images/academy.png)

Ten interactive lessons run in the real editor, on a practice design. You can skip, restart and continue them later.

|     | Lesson                   |     | Lesson                      |
| --- | ------------------------ | --- | --------------------------- |
| 1   | What is a database?      | 6   | Foreign keys                |
| 2   | Tables, rows and columns | 7   | Three kinds of relationship |
| 3   | Your first table         | 8   | From diagram to SQL         |
| 4   | Data types               | 9   | Constraints and indexes     |
| 5   | Primary keys             | 10  | Build a real project        |

Outside the lessons, **beginner mode** shows the essential settings and explains each term. **Advanced mode** shows
everything.

### Schema Inspector

![Advice about a phone number that is stored as a number, with a button that fixes it](docs/images/inspector.png)

The Schema Inspector checks your design as you work. It explains each finding, and many have a **Fix** button.

- **Errors** would make the SQL fail, such as two tables with the same name.
- **Warnings and suggestions** are advice you can ignore, such as money stored as an approximate number, dates stored
  as text, a relationship without an index, or a list inside one column.

### Import and export

| Format      | Import | Export | Good for                                     |
| ----------- | ------ | ------ | -------------------------------------------- |
| SQL         | Yes    | Yes    | Existing databases, `pg_dump`, `mysqldump`   |
| JSON        | Yes    | Yes    | Backups and moving projects between browsers |
| SVG and PNG | No     | Yes    | Documentation and presentations              |
| PDF         | No     | Yes    | Printing and sharing                         |

Before an import is added, you see the tables and a list of everything that can't be kept.

### Made for every screen

<img src="docs/images/phone.png" alt="The diagram on a phone, in Turkish" width="260">

Phones get their own layout instead of a smaller desktop. There are dark and light themes, everything works with a
keyboard, and animations respect the reduced-motion setting.

## Getting started

The quickest way is the [online version](https://schemapilot-one.vercel.app). It needs no installation, and projects stay in your browser. The AI
assistant is off there.

To run SchemaPilot on your own computer, download the project first:

```sh
git clone https://github.com/coderpsycho81/schemapilot.git
cd schemapilot
```

### With Docker

You need [Docker](https://docs.docker.com/get-docker/) with Compose.

```sh
docker compose up --build
```

### With Node.js

You need Node.js 24 or newer and [pnpm](https://pnpm.io/installation) 12.

```sh
pnpm install
pnpm dev
```

Either way, open <http://localhost:3000>.

### First steps

- **New to databases?** Choose **Start learning**, or follow [Your first database](docs/tutorials/your-first-database.md).
- **Want to look around?** Choose **Start designing**. While you have no projects, open the projects page and select
  **Open an example** to get an online store with eight tables.
- **Have a database already?** Select **Import** on the projects page.

If others will use your installation, put it behind a server that provides HTTPS. Browsers block some features, such as
copying to the clipboard, on plain HTTP addresses other than `localhost`.

## Supported databases

| Database   | Version         | Generated SQL is tested on                 |
| ---------- | --------------- | ------------------------------------------ |
| PostgreSQL | 13 or newer     | PGlite, which is PostgreSQL in WebAssembly |
| MySQL      | 8.0.16 or newer | MySQL 8.4, in CI                           |
| SQLite     | 3.23 or newer   | The version included with Node.js          |

The same design becomes different SQL in each database:

| Design           | PostgreSQL    | MySQL            | SQLite                 |
| ---------------- | ------------- | ---------------- | ---------------------- |
| Automatic number | `IDENTITY`    | `AUTO_INCREMENT` | `AUTOINCREMENT`        |
| Enum             | `CREATE TYPE` | `ENUM(...)`      | `TEXT` with `CHECK`    |
| Boolean          | `BOOLEAN`     | `BOOLEAN`        | `INTEGER` with `CHECK` |
| UUID             | `UUID`        | `CHAR(36)`       | `TEXT`                 |
| JSON             | `JSONB`       | `JSON`           | `TEXT`                 |

## Keyboard shortcuts

| Shortcut                                            | Action                   |
| --------------------------------------------------- | ------------------------ |
| <kbd>Alt</kbd> + <kbd>N</kbd>                       | Add a table              |
| <kbd>Alt</kbd> + <kbd>R</kbd>                       | Add a relationship       |
| <kbd>Ctrl</kbd> + <kbd>Z</kbd>                      | Undo                     |
| <kbd>Ctrl</kbd> + <kbd>Shift</kbd> + <kbd>Z</kbd>   | Redo                     |
| <kbd>Delete</kbd>                                   | Delete the selection     |
| <kbd>←</kbd> <kbd>↑</kbd> <kbd>→</kbd> <kbd>↓</kbd> | Move the selected tables |
| <kbd>Shift</kbd> + drag                             | Select several tables    |

On macOS, use Command instead of Ctrl and Option instead of Alt.

## Optional AI assistant

The assistant suggests tables from a description in plain words. You review the suggestion before it is added, and one
undo removes it. It is **off by default**, and everything else works without it.

It needs your own API key from Anthropic, the only supported provider so far. Anthropic charges for each request.

1. Copy `.env.example` to `.env`.
2. Set `SCHEMAPILOT_ASSISTANT_PROVIDER=anthropic` and add your key as `ANTHROPIC_API_KEY`.
3. Start it together with the application:

   ```sh
   docker compose --profile assistant up --build
   ```

Descriptions are sent to Anthropic, but your design is not. The default model, Claude Opus 5.6, requires Anthropic to
keep requests for 30 days. Accounts with zero data retention can choose another model. To run the service without
Docker, or to add another provider, see the [development guide](docs/development/guide.md#the-assistant-service).

## Configuration

Every setting is optional. For Docker, copy `.env.example` to `.env` and change what you need.

| Variable                             | Purpose                                                          | Default           |
| ------------------------------------ | ---------------------------------------------------------------- | ----------------- |
| `SCHEMAPILOT_PORT`                   | Port on your computer, with Docker                               | `3000`            |
| `SCHEMAPILOT_API_URL`                | Address of the assistant service. Docker Compose sets it for you | Not set           |
| `SCHEMAPILOT_ASSISTANT_PROVIDER`     | `anthropic` turns the assistant on                               | Off               |
| `SCHEMAPILOT_ASSISTANT_MODEL`        | The model that suggests designs                                  | `claude-opus-5-6` |
| `SCHEMAPILOT_ASSISTANT_HOURLY_LIMIT` | Suggestions per hour, for all visitors together                  | `30`              |
| `ANTHROPIC_API_KEY`                  | Your key. It never reaches the browser                           | Not set           |

## Technology

| Part              | Built with                                         |
| ----------------- | -------------------------------------------------- |
| Application       | Next.js, React, TypeScript, Tailwind CSS, Radix UI |
| Diagram           | React Flow, with dagre for the automatic layout    |
| Editor state      | Zustand, with projects saved in IndexedDB          |
| SQL editor        | CodeMirror                                         |
| Assistant service | Python, FastAPI, Pydantic                          |
| Tests             | Vitest, Playwright, Pytest, PGlite                 |

```text
apps/web              The application
apps/api              The optional assistant service
packages/schema-core  Schema model, editing commands and design checks
packages/sql-engine   SQL generation for each database
packages/sql-import   Reading SQL scripts
messages              English and Turkish texts
tests/e2e             Browser tests
docs                  Guides and architecture
```

The [architecture overview](docs/architecture/overview.md) explains how the parts work together, and the
[development guide](docs/development/guide.md) lists the commands and tests.

## Privacy and security

- Projects stay in your browser. There is no account and no tracking.
- SchemaPilot only reads and writes SQL text. It never connects to a database or runs SQL.
- Imported files are checked completely before they are used.

Read more in the [security design](docs/architecture/security.md). To report a security problem, follow
[SECURITY.md](SECURITY.md).

## Known limitations

- **Projects live in one browser.** Clearing its data deletes them, so export important projects as JSON.
- **Import covers tables.** Triggers, views, functions and data are left out, and constraints get new names.
- **Rules and default values are kept as text.** Mistakes in them are not found, and renaming or deleting a column does
  not update rules that mention it.
- **Some design checks go by common English and Turkish column names,** so they can miss a problem or point at a column
  that is fine.
- **No migrations.** SchemaPilot writes the SQL for a new database, not for changing an existing one.

## Roadmap

Ideas for later, without dates:

- [ ] Links that share a design
- [ ] Migration scripts from the difference between two designs
- [ ] Accounts with projects on several devices
- [ ] More assistant providers

## Contributing

Bug reports, ideas, translations and code are welcome. Start with [CONTRIBUTING.md](CONTRIBUTING.md), and please follow
the [Code of Conduct](CODE_OF_CONDUCT.md).

## Author

Created by **coderpsycho**:
[GitHub](https://github.com/coderpsycho81) · [LinkedIn](https://www.linkedin.com/in/abd%C3%BClkerimboztepe/)

## License

[MIT](LICENSE). The IBM Plex Mono font files in `apps/web/public/fonts` are under the
[SIL Open Font License](apps/web/public/fonts/LICENSE.txt).
