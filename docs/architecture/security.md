# Security design

## What needs protection

Projects stay in the visitor's browser, and SchemaPilot has no accounts and no database of its own. The main risks are
imported files that attack the page, generated SQL that does something unexpected, and misuse of the assistant's key.

## Measures

| Risk                            | Measure                                                                                          |
| ------------------------------- | ------------------------------------------------------------------------------------------------ |
| Scripts in names or files       | React escapes text, `drawDiagram` escapes XML, and the page renders no raw HTML                  |
| Injected scripts                | `src/proxy.ts` sends a Content Security Policy with a new nonce for every response               |
| Harmful project files           | Files are limited to 10 MB and validated completely, including every reference                   |
| Imported SQL                    | It is only read, never executed                                                                  |
| SQL injection through names     | The SQL engine quotes names and text by the rules of each database                               |
| SQL injection through rules     | `isContainedExpression` rejects text that could end the statement around it                      |
| Embedding in other sites        | `frame-ancestors 'none'` and `X-Frame-Options: DENY`                                             |
| Leaking the assistant's key     | Only the assistant service has it, and Docker Compose does not publish that service's port       |
| Running up the assistant's bill | An hourly limit for all visitors, length limits, and a content type that other sites cannot send |
| Untrusted assistant output      | Validated twice, treated as data, and applied only after a review                                |
| Dependencies                    | A lockfile, disabled install scripts, `pnpm audit` in CI, and actions pinned to commits          |

## Accepted limits

- Styles may be inline, because the diagram and the SQL editor need them. Scripts may not.
- The hourly limit is kept in memory. It resets when the service restarts, and each server process counts by itself.
- The assistant has no sign-in. A public installation should add one or a stricter limit in front of it.
- HTTPS and its `Strict-Transport-Security` header belong to the server in front of SchemaPilot.
- `isContainedExpression` keeps rules inside their place. It does not judge whether the SQL is sensible, so review
  scripts from people you do not trust before you run them.
