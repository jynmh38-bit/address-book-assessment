# Address Book

A simple Address Book built with **Next.js** (App Router, TypeScript) and **SQLite**.

## Features

- Add, edit, delete, and list contacts (name, phone, email, address)
- Live search across all fields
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

## Project structure

- `src/lib/db.ts` — SQLite connection setup and schema
- `src/app/api/contacts/route.ts` — list (`GET`, with optional `?q=` search) and create (`POST`)
- `src/app/api/contacts/[id]/route.ts` — get, update (`PUT`), and delete (`DELETE`) a single contact
- `src/app/page.tsx` — UI: contact form + searchable contact list

## Notes

- `better-sqlite3` was tried first but its prebuilt native binary segfaulted in this environment, so the app uses Node's built-in `node:sqlite` (`DatabaseSync`) instead — no native compilation needed.
- `cross-env` is used so the `--experimental-sqlite` flag is set consistently across platforms in the npm scripts.
