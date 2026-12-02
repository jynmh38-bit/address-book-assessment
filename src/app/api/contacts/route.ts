import { NextRequest, NextResponse } from "next/server";
import { db, Contact } from "@/lib/db";

export async function GET(request: NextRequest) {
  const q = request.nextUrl.searchParams.get("q")?.trim();

  const contacts = q
    ? (db
        .prepare(
          `SELECT * FROM contacts
           WHERE name LIKE ? OR phone LIKE ? OR email LIKE ? OR address LIKE ?
           ORDER BY name COLLATE NOCASE ASC`
        )
        .all(`%${q}%`, `%${q}%`, `%${q}%`, `%${q}%`) as Contact[])
    : (db
        .prepare(`SELECT * FROM contacts ORDER BY name COLLATE NOCASE ASC`)
        .all() as Contact[]);

  return NextResponse.json(contacts);
}

export async function POST(request: NextRequest) {
  const body = await request.json();
  const name = (body.name ?? "").trim();

  if (!name) {
    return NextResponse.json({ error: "Name is required" }, { status: 400 });
  }

  const phone = (body.phone ?? "").trim() || null;
  const email = (body.email ?? "").trim() || null;
  const address = (body.address ?? "").trim() || null;

  const result = db
    .prepare(
      `INSERT INTO contacts (name, phone, email, address) VALUES (?, ?, ?, ?)`
    )
    .run(name, phone, email, address);

  const contact = db
    .prepare(`SELECT * FROM contacts WHERE id = ?`)
    .get(result.lastInsertRowid) as Contact;

  return NextResponse.json(contact, { status: 201 });
}
