import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import type { NextRequest as NextRequestType } from "next/server";

const tmpDb = path.join(os.tmpdir(), `addressbook-test-${Date.now()}.db`);
process.env.ADDRESSBOOK_DB_PATH = tmpDb;

let list: typeof import("../src/app/api/contacts/route").GET;
let create: typeof import("../src/app/api/contacts/route").POST;
let getOne: typeof import("../src/app/api/contacts/[id]/route").GET;
let update: typeof import("../src/app/api/contacts/[id]/route").PUT;
let remove: typeof import("../src/app/api/contacts/[id]/route").DELETE;
let NextRequest: typeof NextRequestType;

before(async () => {
  ({ GET: list, POST: create } = await import("../src/app/api/contacts/route"));
  ({ GET: getOne, PUT: update, DELETE: remove } = await import(
    "../src/app/api/contacts/[id]/route"
  ));
  ({ NextRequest } = await import("next/server"));
});

function req(url: string, init?: RequestInit) {
  return new NextRequest(new URL(url, "http://localhost"), init);
}

function ctx(id: number | string) {
  return { params: Promise.resolve({ id: String(id) }) };
}

after(() => {
  for (const ext of ["", "-wal", "-shm", "-journal"]) {
    try {
      fs.rmSync(tmpDb + ext, { force: true });
    } catch {
      // Windows may still hold a lock on the file
    }
  }
});

const JANE = {
  name: "Jane Doe",
  email: "jane@example.com",
  phone: "012-3456789",
  address: "Kuala Lumpur",
};

test("full CRUD + search + validation + duplicate flow", async () => {
  // Reject missing name
  const invalidRes = await create(
    req("/api/contacts", { method: "POST", body: JSON.stringify({ name: "" }) })
  );
  assert.equal(invalidRes.status, 400);

  // Reject missing phone/email/address
  const missingFieldsRes = await create(
    req("/api/contacts", { method: "POST", body: JSON.stringify({ name: "Bad" }) })
  );
  assert.equal(missingFieldsRes.status, 400);

  const badEmailRes = await create(
    req("/api/contacts", {
      method: "POST",
      body: JSON.stringify({ ...JANE, name: "Bad", email: "not-an-email" }),
    })
  );
  assert.equal(badEmailRes.status, 400);

  // Create
  const createRes = await create(
    req("/api/contacts", { method: "POST", body: JSON.stringify(JANE) })
  );
  assert.equal(createRes.status, 201);
  const jane = await createRes.json();
  assert.equal(jane.name, "Jane Doe");

  // Duplicate email is rejected (case-insensitive), even with a different phone
  const dupRes = await create(
    req("/api/contacts", {
      method: "POST",
      body: JSON.stringify({
        ...JANE,
        name: "Jane Clone",
        email: "JANE@example.com",
        phone: "019-9999999",
      }),
    })
  );
  assert.equal(dupRes.status, 409);

  // Duplicate name is rejected (case-insensitive), even with different email/phone
  const dupNameRes = await create(
    req("/api/contacts", {
      method: "POST",
      body: JSON.stringify({
        ...JANE,
        name: "JANE DOE",
        email: "someone-else@example.com",
        phone: "019-9999999",
      }),
    })
  );
  assert.equal(dupNameRes.status, 409);
  assert.match((await dupNameRes.json()).error, /name/i);

  // List
  const listRes = await list(req("/api/contacts"));
  const all = await listRes.json();
  assert.equal(all.data.length, 1);
  assert.equal(all.total, 1);

  // Search matches
  const searchHit = await list(req("/api/contacts?q=lumpur"));
  assert.equal((await searchHit.json()).data.length, 1);

  // Search misses
  const searchMiss = await list(req("/api/contacts?q=penang"));
  assert.equal((await searchMiss.json()).data.length, 0);

  // Get one
  const getRes = await getOne(req(`/api/contacts/${jane.id}`), ctx(jane.id));
  assert.equal(getRes.status, 200);

  // Get missing
  const missingRes = await getOne(req("/api/contacts/999999"), ctx(999999));
  assert.equal(missingRes.status, 404);

  // Update
  const updateRes = await update(
    req(`/api/contacts/${jane.id}`, {
      method: "PUT",
      body: JSON.stringify({ ...JANE, name: "Jane Smith" }),
    }),
    ctx(jane.id)
  );
  assert.equal(updateRes.status, 200);
  assert.equal((await updateRes.json()).name, "Jane Smith");

  // Update with invalid phone
  const badUpdateRes = await update(
    req(`/api/contacts/${jane.id}`, {
      method: "PUT",
      body: JSON.stringify({ ...JANE, name: "Jane Smith", phone: "abcdef" }),
    }),
    ctx(jane.id)
  );
  assert.equal(badUpdateRes.status, 400);

  // Update with a missing required field (address)
  const missingAddressRes = await update(
    req(`/api/contacts/${jane.id}`, {
      method: "PUT",
      body: JSON.stringify({ name: "Jane Smith", phone: JANE.phone, email: JANE.email }),
    }),
    ctx(jane.id)
  );
  assert.equal(missingAddressRes.status, 400);

  // Update missing contact
  const updateMissingRes = await update(
    req("/api/contacts/999999", { method: "PUT", body: JSON.stringify({ name: "X" }) }),
    ctx(999999)
  );
  assert.equal(updateMissingRes.status, 404);

  // Delete
  const deleteRes = await remove(req(`/api/contacts/${jane.id}`), ctx(jane.id));
  assert.equal(deleteRes.status, 200);

  // Delete missing contact
  const deleteMissingRes = await remove(req("/api/contacts/999999"), ctx(999999));
  assert.equal(deleteMissingRes.status, 404);

  // Confirm empty afterwards
  const finalList = await (await list(req("/api/contacts"))).json();
  assert.equal(finalList.data.length, 0);
});

test("pagination", async () => {
  for (let i = 1; i <= 25; i++) {
    const res = await create(
      req("/api/contacts", {
        method: "POST",
        body: JSON.stringify({
          name: `Page Contact ${String(i).padStart(2, "0")}`,
          phone: `01${String(10000000 + i)}`,
          email: `page${i}@example.com`,
          address: "Somewhere",
        }),
      })
    );
    assert.equal(res.status, 201);
  }

  const defaultPage = await (await list(req("/api/contacts?q=Page Contact"))).json();
  assert.equal(defaultPage.page, 1);
  assert.equal(defaultPage.pageSize, 5);
  assert.equal(defaultPage.total, 25);
  assert.equal(defaultPage.totalPages, 5);
  assert.equal(defaultPage.data.length, 5);
  // Sorted alphabetically, so page 1 starts at "Page Contact 01"
  assert.equal(defaultPage.data[0].name, "Page Contact 01");

  const page2 = await (
    await list(req("/api/contacts?q=Page Contact&page=2"))
  ).json();
  assert.equal(page2.data.length, 5);
  // Page 1 holds contacts 01-05, so page 2 starts at 06
  assert.equal(page2.data[0].name, "Page Contact 06");

  const pastLastPage = await (
    await list(req("/api/contacts?q=Page Contact&page=99"))
  ).json();
  assert.equal(pastLastPage.data.length, 0);
  assert.equal(pastLastPage.page, 99);

  const customPageSize = await (
    await list(req("/api/contacts?q=Page Contact&pageSize=10"))
  ).json();
  assert.equal(customPageSize.data.length, 10);
  assert.equal(customPageSize.totalPages, 3);

  // Clean up this test's contacts so it doesn't affect other tests.
  const everyPageContact = await (
    await list(req("/api/contacts?q=Page Contact&pageSize=100"))
  ).json();
  for (const contact of everyPageContact.data) {
    await remove(req(`/api/contacts/${contact.id}`), ctx(contact.id));
  }
});

test("search treats % and _ as literal characters, not SQL wildcards", async () => {
  const createRes = await create(
    req("/api/contacts", {
      method: "POST",
      body: JSON.stringify({
        name: "Discount Co",
        phone: "0191234567",
        email: "deal@example.com",
        address: "Has a 50% off sign",
      }),
    })
  );
  const contact = await createRes.json();

  // A literal "%" in the search term should not match every contact.
  const percentSearch = await (await list(req("/api/contacts?q=" + encodeURIComponent("%")))).json();
  assert.equal(percentSearch.total, 1);
  assert.equal(percentSearch.data[0].id, contact.id);

  // An unrelated search should not match.
  const noMatch = await (await list(req("/api/contacts?q=" + encodeURIComponent("90% off")))).json();
  assert.equal(noMatch.total, 0);

  await remove(req(`/api/contacts/${contact.id}`), ctx(contact.id));
});
