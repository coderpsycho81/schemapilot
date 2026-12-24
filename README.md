# SchemaPilot

Design databases visually, learn how they work, and get SQL you can use. In English and Turkish.

[Türkçe](README.tr.md)

![The editor with an online store: tables and their relationships, the settings of one table and the generated SQL](docs/images/editor.png)

## Why SchemaPilot

Database tools usually expect you to know databases already. SchemaPilot has two audiences: people who have never
seen a table, and developers who want to sketch a schema quickly. Both work in the same editor. It needs no account,
and projects stay in your browser.

## Features

- **Visual editor:** tables, columns, keys, constraints, indexes and relationships, with undo and automatic layout.
- **SQL for three databases:** PostgreSQL, MySQL and SQLite, updated as you design.
- **SchemaPilot Academy:** ten interactive lessons in the real editor, from "What is a database?" to a project.
- **Beginner and advanced modes:** beginner mode shows the essential settings and explains database terms.
- **Schema Inspector:** finds errors and possible improvements, explains them, and fixes many with one click.
- **Edit as SQL:** change the design by editing its SQL, after reviewing the differences.
- **Import and export:** see the table below.
- **Desktop and phone layouts, dark and light themes, keyboard access.**
- **Optional AI assistant:** suggests tables from a description. It is off by default.

| Format      | Import | Export |
| ----------- | ------ | ------ |
| SQL         | Yes    | Yes    |
| JSON        | Yes    | Yes    |
| SVG and PNG | No     | Yes    |
| PDF         | No     | Yes    |

| The Academy                                                                   | On a phone                                                   |
| ----------------------------------------------------------------------------- | ------------------------------------------------------------ |
| ![A lesson that shows how orders point at customers](docs/images/academy.png) | ![The diagram on a phone, in Turkish](docs/images/phone.png) |

New to databases? Start with [Your first database](docs/tutorials/your-first-database.md).

## Run it with Docker

You need [Docker](https://docs.docker.com/get-docker/) with Compose. In the project folder:

```sh
docker compose up --build
```

Open <http://localhost:3000>. To use another port, copy `.env.example` to `.env` and change `SCHEMAPILOT_PORT`.

If others will use it, put it behind a server that provides HTTPS. Browsers block some features, such as copying to
the clipboard, on plain HTTP addresses other than `localhost`.

## Run it for development

You need Node.js 24 or newer and [pnpm](https://pnpm.io/installation) 12.

```sh
pnpm install
pnpm dev
```

Open <http://localhost:3000>. The [development guide](docs/development/guide.md) covers tests and other commands.

## Supported databases

| Database   | Version         | Tested on                                  |
| ---------- | --------------- | ------------------------------------------ |
| PostgreSQL | 13 or newer     | PGlite, which is PostgreSQL in WebAssembly |
| MySQL      | 8.0.16 or newer | MySQL 8.4, in CI                           |
| SQLite     | 3.23 or newer   | The version included with Node.js          |

SchemaPilot only reads and writes SQL text. It never connects to a database or runs SQL.

## Optional AI assistant

The assistant suggests tables from a description in plain words. You review the suggestion before it is added, and
adding it is a single undo step. The rest of SchemaPilot does not need it.

It needs an API key from Anthropic, the only supported provider so far. Anthropic charges for each request.

1. Copy `.env.example` to `.env`, set `SCHEMAPILOT_ASSISTANT_PROVIDER=anthropic` and add your key.
2. Run `docker compose --profile assistant up --build`.

The [development guide](docs/development/guide.md#the-assistant-service) explains how to run it without Docker.
Descriptions are sent to Anthropic. The default model, Claude Opus 5.6, requires Anthropic to keep requests for 30
days. Accounts with zero data retention can choose another model.

## Environment variables

All of them are optional.

| Variable                             | Used by           | Purpose                                                     |
| ------------------------------------ | ----------------- | ----------------------------------------------------------- |
| `SCHEMAPILOT_PORT`                   | Docker Compose    | Port on your computer. Default: 3000                        |
| `SCHEMAPILOT_API_URL`                | Web application   | Address of the assistant service. Docker Compose sets it    |
| `SCHEMAPILOT_ASSISTANT_PROVIDER`     | Assistant service | `anthropic` turns the assistant on                          |
| `SCHEMAPILOT_ASSISTANT_MODEL`        | Assistant service | The model that designs schemas. Default: `claude-opus-5-6`  |
| `SCHEMAPILOT_ASSISTANT_HOURLY_LIMIT` | Assistant service | Suggestions per hour for all visitors together. Default: 30 |
| `ANTHROPIC_API_KEY`                  | Assistant service | Your key. It never reaches the browser                      |

## Known limitations

- **Projects live in one browser.** Clearing its data deletes them, so export important projects as JSON.
- **Import covers tables.** Triggers, views, functions and data are left out, and constraints get new names. The
  review lists everything that is left out or changed.
- **Rules and default values are kept as text.** Mistakes in them are not found, and renaming or deleting a column does
  not update rules that mention it.
- **Some design checks recognize columns by common English and Turkish names,** so they can miss a problem or point at
  a column that is fine.
- **No migrations.** SchemaPilot writes the SQL for a new database, not for changing an existing one.

## Roadmap

Ideas for later, without dates:

- Links that share a design
- Migration scripts from the difference between two designs
- Accounts with projects on several devices
- More assistant providers

## Contributing

Bug reports, ideas and pull requests are welcome. See [CONTRIBUTING.md](CONTRIBUTING.md) and the
[architecture overview](docs/architecture/overview.md). Please report security problems as described in
[SECURITY.md](SECURITY.md).

## Author

Created by **coderpsycho**: [GitHub](https://github.com/coderpsycho81) · [LinkedIn](https://www.linkedin.com/in/abd%C3%BClkerimboztepe/)

## License

[MIT](LICENSE). The IBM Plex Mono font files in `apps/web/public/fonts` are under the
[SIL Open Font License](apps/web/public/fonts/LICENSE.txt).
