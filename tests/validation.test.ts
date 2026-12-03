import { test } from "node:test";
import assert from "node:assert/strict";
import { validateContact } from "../src/lib/validation";

const FULL_CONTACT = {
  name: "Jane Doe",
  phone: "012-345 6789",
  email: "jane@example.com",
  address: "123 Main St",
};

test("accepts a fully filled-in contact", () => {
  const result = validateContact(FULL_CONTACT);
  assert.equal(result.valid, true);
});

test("rejects a missing name", () => {
  const result = validateContact({ ...FULL_CONTACT, name: undefined });
  assert.equal(result.valid, false);
  if (!result.valid) assert.match(result.error, /name/i);
});

test("rejects a blank/whitespace-only name", () => {
  const result = validateContact({ ...FULL_CONTACT, name: "   " });
  assert.equal(result.valid, false);
});

test("rejects a missing phone", () => {
  const result = validateContact({ ...FULL_CONTACT, phone: undefined });
  assert.equal(result.valid, false);
  if (!result.valid) assert.match(result.error, /phone/i);
});

test("rejects a blank phone", () => {
  const result = validateContact({ ...FULL_CONTACT, phone: "   " });
  assert.equal(result.valid, false);
  if (!result.valid) assert.match(result.error, /phone/i);
});

test("rejects a phone number with letters", () => {
  const result = validateContact({ ...FULL_CONTACT, phone: "call-me-maybe" });
  assert.equal(result.valid, false);
  if (!result.valid) assert.match(result.error, /phone/i);
});

test("accepts a phone number with digits, spaces, and punctuation", () => {
  const result = validateContact({ ...FULL_CONTACT, phone: "+60 12-345 6789" });
  assert.equal(result.valid, true);
});

test("strips spaces, dashes, and parentheses from the stored phone number", () => {
  const result = validateContact({ ...FULL_CONTACT, phone: "+60 12-345 6789" });
  assert.equal(result.valid, true);
  if (result.valid) assert.equal(result.data.phone, "+60123456789");
});

test("standardizes a dashed local phone number to digits only", () => {
  const result = validateContact({ ...FULL_CONTACT, phone: "012-3456789" });
  assert.equal(result.valid, true);
  if (result.valid) assert.equal(result.data.phone, "0123456789");
});

test("rejects a missing email", () => {
  const result = validateContact({ ...FULL_CONTACT, email: undefined });
  assert.equal(result.valid, false);
  if (!result.valid) assert.match(result.error, /email/i);
});

test("rejects a blank email", () => {
  const result = validateContact({ ...FULL_CONTACT, email: "   " });
  assert.equal(result.valid, false);
  if (!result.valid) assert.match(result.error, /email/i);
});

test("rejects an invalid email", () => {
  const result = validateContact({ ...FULL_CONTACT, email: "not-an-email" });
  assert.equal(result.valid, false);
  if (!result.valid) assert.match(result.error, /email/i);
});

test("rejects a missing address", () => {
  const result = validateContact({ ...FULL_CONTACT, address: undefined });
  assert.equal(result.valid, false);
  if (!result.valid) assert.match(result.error, /address/i);
});

test("rejects a blank address", () => {
  const result = validateContact({ ...FULL_CONTACT, address: "   " });
  assert.equal(result.valid, false);
  if (!result.valid) assert.match(result.error, /address/i);
});

test("trims whitespace on all fields", () => {
  const result = validateContact({
    name: "  Jane  ",
    phone: "  012-345 6789  ",
    email: "  jane@example.com  ",
    address: "  123 Main St  ",
  });
  assert.equal(result.valid, true);
  if (result.valid) {
    assert.equal(result.data.name, "Jane");
    assert.equal(result.data.phone, "0123456789");
    assert.equal(result.data.email, "jane@example.com");
    assert.equal(result.data.address, "123 Main St");
  }
});
