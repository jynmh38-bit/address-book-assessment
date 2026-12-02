import { NextRequest, NextResponse } from "next/server";
import { db, Contact } from "@/lib/db";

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

  const body = await request.json();
  const name = (body.name ?? "").trim();

  if (!name) {
    return NextResponse.json({ error: "Name is required" }, { status: 400 });
  }

  const phone = (body.phone ?? "").trim() || null;
  const email = (body.email ?? "").trim() || null;
  const address = (body.address ?? "").trim() || null;

  db.prepare(
    `UPDATE contacts SET name = ?, phone = ?, email = ?, address = ? WHERE id = ?`
  ).run(name, phone, email, address, contactId);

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
