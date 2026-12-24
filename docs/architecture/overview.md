# Architecture overview

This document records the agreed design. The [security design](security.md) has its own page. Sections marked _planned_ are not implemented yet.

## Principles

- **The browser runs the core product.** Editing, SQL generation, validation, import and export work
  without an account or a server. An API is only needed for the optional AI assistant and, later, cloud sync.
- **One schema document is the source of truth.** The canvas, SQL, diagnostics and exports are derived from it.
- **Packages contain no interface text.** They return codes and parameters that the application translates.

```
 Canvas   Inspector   SQL panel   Academy   AI proposal   Import
    └─────────┴───────────┴─────┬─────┴──────────┴──────────┘
                         commands (pure functions)
                                ↓
                  Schema document (single source of truth)
                                ↓
        validation · SQL engine · exporters · diff · local storage
```

## Preferences and language

The server reads the `sp_locale` and `sp_theme` cookies, so the first paint is already correct.

1. A saved manual choice always wins.
2. Otherwise the most preferred browser language decides. `tr` and its regional variants select Turkish.
3. Every other language selects English.

The server uses the `Accept-Language` header. If a request has none, the browser checks `navigator.languages`.
Only manual choices are saved. Time zones play no part in language detection.

`use-intl` provides translations, and `messages/*.json` holds all interface text. Type checking and a unit test
keep both catalogs in step.

## Workspace layout

Screens at least 64rem wide get resizable panels, and their sizes are kept in local storage. Smaller screens get
one view at a time with bottom tabs, instead of a shrunken desktop layout.

## Schema model

`packages/schema-core` holds the document model, the editing commands and validation. It has no interface code.

- Tables, columns and constraints have stable IDs, so renaming never breaks a reference.
- Every change is a pure function that takes a document and returns a new one. An edit without effect returns the
  same object, which is how the history and autosave know to ignore it.
- Cardinality is derived. A foreign key is one-to-many, or one-to-one when its columns are unique. Many-to-many
  is a junction table.
- Foreign key columns always share the type of the column they reference. Changing the referenced type updates
  them, and their own type cannot be edited.
- Unfinished relationships are temporary interface state and never enter the document.
- Column types are logical. A column can also set an exact type for a single database.
- Enum values belong to their column, and a foreign key to that column shares them.
- Default expressions and CHECK rules are plain SQL text. `isContainedExpression` rejects text that could end the
  statement around it. Renaming a column does not update the rules that mention it.
- Canvas positions are stored apart from the tables.
- Edits that would make a database reject the schema, such as duplicate names, are allowed but reported by
  `validateSchema`, because people pass through such states while typing.

## Editor

Each open project has its own store, created by `createEditorStore`. Nothing is global, so lessons run the same
editor on a practice document.

- **History** keeps up to 100 earlier documents. They share unchanged parts, so this is cheap. Typing in one field
  or dragging a table counts as one step.
- **Canvas** nodes and lines are derived from the document. React Flow only holds the positions of tables while
  they are being dragged. Line ends are calculated from fixed row sizes instead of being measured.

- **Modes** decide which settings are visible, never what a design may contain. Beginner mode still shows an
  advanced setting when the design already uses it. New visitors start in beginner mode.

## Academy

A lesson is data: a starting design and a list of steps. A step explains something, sets a task in the editor, or
asks an optional question. Lesson texts live in the message catalogs.

- **Tasks check the result, not the clicks.** `isDone` looks at the editor state, so every way of reaching the goal
  counts, including keyboard shortcuts and undo.
- **Tasks have a solution.** `solve` powers "Do it for me". A unit test solves every lesson with it, which proves
  that each one can be finished.
- **Highlights use `data-guide` attributes.** A task lists controls in order of preference, and the first one on
  screen is highlighted. The same list therefore leads through the tabs of the small-screen layout.
- **Lessons use beginner mode**, plus any settings that the lesson teaches.
- **Practice designs are not projects.** Only the last lesson offers to keep its design as one.

Progress is stored in local storage through `StoredValue`, which an account store can implement later. Saved data
is validated part by part, so changing one lesson does not reset the others.

## Saving

Projects are saved in IndexedDB through the `ProjectRepository` interface, which a cloud store can implement later.
Changes are written after a short pause and when the page is hidden.

Every save states the revision it is based on. If another tab saved in between, the save is refused and the person
chooses between loading the other version and keeping a copy. Loaded data is validated, including every reference.

## SQL generation

`packages/sql-engine` turns a document into SQL. It depends only on `schema-core`, so it can be published separately.

1. `validateSchema` and the limits of the chosen database are checked. If anything fails, the result is a list of
   problems instead of SQL.
2. Tables are ordered so that referenced tables come first. When tables refer to each other, PostgreSQL and MySQL
   add the remaining foreign keys with `ALTER TABLE`. SQLite accepts forward references.
3. One writer produces the statements, and a `DialectAdapter` supplies what differs between databases.

Output is deterministic: names are derived from the design, and nothing depends on time or canvas positions. Notes
list what a database will not do, such as SQLite not enforcing text length.

| Design           | PostgreSQL    | MySQL 8.0.16+    | SQLite                      |
| ---------------- | ------------- | ---------------- | --------------------------- |
| Automatic number | `IDENTITY`    | `AUTO_INCREMENT` | `INTEGER ... AUTOINCREMENT` |
| Enum             | `CREATE TYPE` | `ENUM(...)`      | `TEXT` with `CHECK`         |
| Boolean          | `BOOLEAN`     | `BOOLEAN`        | `INTEGER` with `CHECK`      |
| UUID             | `UUID`        | `CHAR(36)`       | `TEXT`                      |
| JSON             | `JSONB`       | `JSON`           | `TEXT`                      |
| Descriptions     | `COMMENT ON`  | `COMMENT`        | `--` comments               |

Tests run the output on PostgreSQL (PGlite) and SQLite, including schemas built by random edits. The MySQL tests
run when `MYSQL_URL` is set, as in CI. They create and drop a database named `schemapilot_engine_test`.

The SQL panel itself is read-only. "Edit as SQL" opens a separate editor.

## Schema Inspector

Two sources feed the Schema Inspector. `validateSchema` and the SQL engine report **errors**, which stop SQL from being
generated. `inspectDesign` in `schema-core` reports **warnings** and **suggestions**, which never block anything. Both
return codes, and the interface holds the texts.

A finding carries a fix only when the change is safe to make without asking, such as adding an index. Splitting
columns into a new table needs a decision, so those findings only explain. Fixes run through the editing commands,
and `fixFindings` checks each finding again first, because an earlier fix may have settled it.

Lessons leave the Schema Inspector out so that it does not compete with their instructions.

## AI assistant

```text
browser -> /api/assistant (Next.js) -> apps/api (FastAPI) -> provider
```

- **Optional.** The browser asks whether an assistant exists and shows the button only then. Nothing else depends on it.
- **Keys stay in the service.** The browser talks only to its own origin.
- **Providers are replaceable.** A provider implements `SchemaProvider`, one method that turns a description into a
  `SchemaProposal`. `create_provider` chooses one from the settings.
- **Output is untrusted.** The service validates the proposal, and the browser validates it again with
  `parseProposal`. Both sides test against `tests/fixtures/schema-proposal.json`, which keeps the formats in step.
- **Proposals are data, never SQL.** `buildProposal` creates the tables with the same commands as the editor. It only
  adds tables and never changes or removes existing ones. Nothing is added until the user accepts.
- **Cost is bounded** by an hourly limit for all visitors together, and by the length of descriptions. The limit is
  kept in memory for each server process.

The assistant does not see the current design, so it cannot extend existing tables or connect new ones to them.

## Editing as SQL and import

`packages/sql-import` turns SQL into a schema document. It has its own reader for CREATE TABLE, CREATE INDEX,
CREATE TYPE, ALTER TABLE and COMMENT instead of using a general SQL parser:

- `node-sql-parser` rejected ordinary MySQL and SQLite table options, and dropped collations without a trace.
- `libpg-query` is a 1.7 MB download and does not return the original text of rules and defaults.

The reader keeps that original text. The price is that mistakes inside rules and defaults are not found.

- **Nothing disappears silently.** Whatever the document cannot hold is returned as a report with its line, and the
  review lists it.
- **A mistake costs one statement.** Reading continues with the next one.
- **Round trips are tested.** Random designs are generated as SQL, read back and generated again, with equal results.

"Edit as SQL" compares three versions: the current design, its SQL before the edit and the SQL after it. Only
differences between the two SQL versions are applied, so details that one database cannot express, canvas positions
and IDs stay untouched. A column that disappears while a similar one appears in its place counts as renamed.

JSON import accepts project files. They are validated, and imported tables get new IDs.

## Pictures and PDF

`drawDiagram` draws an SVG from the document, not from the page, so the result does not depend on zoom or theme. It
shares its geometry and line routing with the canvas. PNG and PDF are made from the same SVG in the browser. Both
embed IBM Plex Mono, because the default PDF fonts lack Turkish letters. The PDF libraries load on first use.

## Large designs

Tables and foreign keys never change in place. The canvas uses this to hand over the same node and edge objects until
something differs, so an edit only renders the tables it touches. SQL and design checks follow once
typing pauses, and copying or downloading SQL always uses the latest design.

## Sharing (planned)

A share link carries the compressed schema in the URL fragment, which browsers do not send to the server.

## Roadmap

| Phase | Scope                                                                    | Status |
| ----- | ------------------------------------------------------------------------ | ------ |
| 1     | Workspace foundation, design tokens, application shell, languages, CI    | Done   |
| 2     | Schema model, canvas, column and relationship editing, undo, local saves | Done   |
| 3     | SQL generation for three dialects, SQL and JSON export                   | Done   |
| 4     | SchemaPilot Academy, beginner and advanced modes                         | Done   |
| 5     | Schema Inspector and optional AI assistant                               | Done   |
| 6     | Import, "Edit as SQL", image and PDF export, accessibility, performance  | Done   |
| 7     | Documentation, Docker, security audit, release preparation               | Done   |
