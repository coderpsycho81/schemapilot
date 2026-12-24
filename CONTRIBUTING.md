# Contributing to SchemaPilot

Thank you for helping. Bug reports, translations, documentation and code are all welcome.

## Before you start

- For a bug, open an issue with the steps to reproduce it. An exported project or some SQL helps a lot.
- For a larger change, open an issue first, so that we can agree on the direction.
- By contributing, you agree that your work is published under the [MIT License](LICENSE).
- Everyone follows the [Code of Conduct](CODE_OF_CONDUCT.md).

## Making a change

1. Set up the project with the [development guide](docs/development/guide.md), and read the
   [architecture overview](docs/architecture/overview.md) for the parts you touch.
2. Create a branch and keep the change to one topic.
3. Add tests for new behavior.
4. Run the checks:

   ```sh
   pnpm format:check
   pnpm lint
   pnpm typecheck
   pnpm test
   pnpm unused
   ```

5. If the interface changed, also run `pnpm build` and `pnpm test:e2e`, and look at it on a desktop and a phone size, in
   both themes and both languages.

## What we look for

- **Clear for beginners.** Explain database terms in plain words, and do not hide problems.
- **Both languages.** Every interface text exists in `messages/en.json` and `messages/tr.json`. SQL keywords are never
  translated.
- **Correct SQL.** Changes to generated SQL need a test that runs it on a real database.
- **Nothing lost silently.** Import reports whatever it cannot keep.
- **Accessible.** Everything works with a keyboard and has a readable name.
- **Few dependencies.** Say why a new one is worth it.
