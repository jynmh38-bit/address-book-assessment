# Address Book

A simple Address Book built with **Next.js** (App Router, TypeScript) and **SQLite**.

## Features

- Add, edit, delete, and list contacts (name, phone, email, address), numbered and paginated (5 per page)
- Live search across all fields
- Server-side validation: name, phone, email, and address are all required; email/phone must also be well-formed
- Duplicate detection: rejects a new/updated contact that reuses another contact's name, email, or phone (409)
- SQLite persistence via Node's built-in `node:sqlite` module (no native build step required)

## Requirements

- Node.js **22.5+** (uses the built-in `node:sqlite` module, enabled via the `--experimental-sqlite` flag)

## Getting Started

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). A SQLite database file (`addressbook.db`) is created automatically in the project root on first run, with a `contacts` table.

## Production build

```bash
npm run build
npm run start
```

## Tests

```bash
npm test
```

Runs an automated suite (Node's built-in test runner, via `tsx`):

- `tests/validation.test.ts` — unit tests for name/email/phone validation
- `tests/api-contacts.test.ts` — integration tests that call the real API route handlers against an isolated temporary SQLite database, covering create/list/search/update/delete, pagination, 404s, and duplicate-contact (409) rejection

## Project structure

- `src/lib/db.ts` — SQLite connection setup, schema, and duplicate-contact lookup
- `src/lib/validation.ts` — shared input validation for name/phone/email
- `src/app/api/contacts/route.ts` — list (`GET`, with optional `?q=` search) and create (`POST`)
- `src/app/api/contacts/[id]/route.ts` — get, update (`PUT`), and delete (`DELETE`) a single contact
- `src/app/page.tsx` — UI: contact form + searchable contact list

## Notes

- Uses Node's built-in `node:sqlite` (`DatabaseSync`) instead of `better-sqlite3`, so there's no native module to compile.
- `cross-env` sets the `--experimental-sqlite` flag consistently across platforms in the npm scripts.
