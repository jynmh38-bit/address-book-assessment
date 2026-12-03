import { DatabaseSync } from "node:sqlite";
import path from "path";

const dbPath =
  process.env.ADDRESSBOOK_DB_PATH ?? path.join(process.cwd(), "addressbook.db");

const globalForDb = globalThis as unknown as { db?: DatabaseSync };

export const db = globalForDb.db ?? new DatabaseSync(dbPath);
globalForDb.db = db;

db.exec("PRAGMA busy_timeout = 5000");
db.exec("PRAGMA journal_mode = WAL");

db.exec(`
  CREATE TABLE IF NOT EXISTS contacts (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    phone TEXT,
    email TEXT,
    address TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  )
`);

export type Contact = {
  id: number;
  name: string;
  phone: string | null;
  email: string | null;
  address: string | null;
  created_at: string;
};

export type DuplicateField = "name" | "email" | "phone";

export type DuplicateMatch = {
  field: DuplicateField;
  contact: Contact;
};

// checked in order so we know which field actually collided
const DUPLICATE_CHECKS: { field: DuplicateField; sql: string }[] = [
  { field: "name", sql: "LOWER(name) = LOWER(?)" },
  { field: "email", sql: "LOWER(email) = LOWER(?)" },
  { field: "phone", sql: "phone = ?" },
];

export function findDuplicateContact(
  input: { name: string; email: string; phone: string },
  excludeId?: number
): DuplicateMatch | undefined {
  for (const check of DUPLICATE_CHECKS) {
    let sql = `SELECT * FROM contacts WHERE ${check.sql}`;
    const params: (string | number)[] = [input[check.field]];

    if (excludeId !== undefined) {
      sql += " AND id != ?";
      params.push(excludeId);
    }

    const match = db.prepare(sql).get(...params) as Contact | undefined;
    if (match) return { field: check.field, contact: match };
  }

  return undefined;
}

const DUPLICATE_FIELD_LABEL: Record<DuplicateField, string> = {
  name: "name",
  email: "email address",
  phone: "phone number",
};

export function duplicateContactError(match: DuplicateMatch): string {
  return `A contact with this ${DUPLICATE_FIELD_LABEL[match.field]} already exists (${match.contact.name})`;
}

// escape LIKE wildcards so a literal "%" or "_" in a search doesn't match everything
export function escapeLikePattern(input: string): string {
  return input.replace(/[\\%_]/g, "\\$&");
}
