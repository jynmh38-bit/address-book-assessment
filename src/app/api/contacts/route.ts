import { NextRequest, NextResponse } from "next/server";
import {
  db,
  Contact,
  findDuplicateContact,
  duplicateContactError,
  escapeLikePattern,
  isUniqueConstraintError,
} from "@/lib/db";
import { validateContact } from "@/lib/validation";

const DEFAULT_PAGE_SIZE = 5;
const MAX_PAGE_SIZE = 100;

function parsePositiveInt(value: string | null, fallback: number, max: number) {
  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed < 1) return fallback;
  return Math.min(parsed, max);
}

export async function GET(request: NextRequest) {
  const q = request.nextUrl.searchParams.get("q")?.trim();
  const page = parsePositiveInt(
    request.nextUrl.searchParams.get("page"),
    1,
    Number.MAX_SAFE_INTEGER
  );
  const pageSize = parsePositiveInt(
    request.nextUrl.searchParams.get("pageSize"),
    DEFAULT_PAGE_SIZE,
    MAX_PAGE_SIZE
  );
  const offset = (page - 1) * pageSize;

  const where = q
    ? `WHERE name LIKE ? ESCAPE '\\' OR phone LIKE ? ESCAPE '\\' OR email LIKE ? ESCAPE '\\' OR address LIKE ? ESCAPE '\\'`
    : "";
  const likeParams = q ? Array(4).fill(`%${escapeLikePattern(q)}%`) : [];

  const { total } = db
    .prepare(`SELECT COUNT(*) as total FROM contacts ${where}`)
    .get(...likeParams) as { total: number };

  const data = db
    .prepare(
      `SELECT * FROM contacts ${where} ORDER BY name COLLATE NOCASE ASC LIMIT ? OFFSET ?`
    )
    .all(...likeParams, pageSize, offset) as Contact[];

  return NextResponse.json({
    data,
    page,
    pageSize,
    total,
    totalPages: Math.max(1, Math.ceil(total / pageSize)),
  });
}

export async function POST(request: NextRequest) {
  const body = await request.json().catch(() => ({}));
  const validation = validateContact(body);

  if (!validation.valid) {
    return NextResponse.json({ error: validation.error }, { status: 400 });
  }

  const { name, phone, email, address } = validation.data;

  const duplicate = findDuplicateContact({ name, email, phone });
  if (duplicate) {
    return NextResponse.json(
      { error: duplicateContactError(duplicate) },
      { status: 409 }
    );
  }

  try {
    const result = db
      .prepare(
        `INSERT INTO contacts (name, phone, email, address) VALUES (?, ?, ?, ?)`
      )
      .run(name, phone, email, address);

    const contact = db
      .prepare(`SELECT * FROM contacts WHERE id = ?`)
      .get(result.lastInsertRowid) as Contact;

    return NextResponse.json(contact, { status: 201 });
  } catch (err) {
    if (isUniqueConstraintError(err)) {
      return NextResponse.json(
        { error: "A contact with this name, email, or phone number already exists" },
        { status: 409 }
      );
    }
    throw err;
  }
}
