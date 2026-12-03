import { NextRequest, NextResponse } from "next/server";
import {
  db,
  Contact,
  findDuplicateContact,
  duplicateContactError,
  isUniqueConstraintError,
} from "@/lib/db";
import { validateContact } from "@/lib/validation";

function getContact(id: number) {
  return db.prepare(`SELECT * FROM contacts WHERE id = ?`).get(id) as
    | Contact
    | undefined;
}

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const contact = getContact(Number(id));

  if (!contact) {
    return NextResponse.json({ error: "Contact not found" }, { status: 404 });
  }

  return NextResponse.json(contact);
}

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const contactId = Number(id);

  if (!getContact(contactId)) {
    return NextResponse.json({ error: "Contact not found" }, { status: 404 });
  }

  const body = await request.json().catch(() => ({}));
  const validation = validateContact(body);

  if (!validation.valid) {
    return NextResponse.json({ error: validation.error }, { status: 400 });
  }

  const { name, phone, email, address } = validation.data;

  const duplicate = findDuplicateContact({ name, email, phone }, contactId);
  if (duplicate) {
    return NextResponse.json(
      { error: duplicateContactError(duplicate) },
      { status: 409 }
    );
  }

  try {
    db.prepare(
      `UPDATE contacts SET name = ?, phone = ?, email = ?, address = ?, updated_at = datetime('now') WHERE id = ?`
    ).run(name, phone, email, address, contactId);
  } catch (err) {
    if (isUniqueConstraintError(err)) {
      return NextResponse.json(
        { error: "A contact with this name, email, or phone number already exists" },
        { status: 409 }
      );
    }
    throw err;
  }

  return NextResponse.json(getContact(contactId));
}

export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const contactId = Number(id);

  if (!getContact(contactId)) {
    return NextResponse.json({ error: "Contact not found" }, { status: 404 });
  }

  db.prepare(`DELETE FROM contacts WHERE id = ?`).run(contactId);

  return NextResponse.json({ success: true });
}
