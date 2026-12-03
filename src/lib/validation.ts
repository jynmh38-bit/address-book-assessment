export type ContactInput = {
  name: string;
  phone: string;
  email: string;
  address: string;
};

export type ValidationResult =
  | { valid: true; data: ContactInput }
  | { valid: false; error: string };

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_RE = /^[0-9+()\-\s]{6,20}$/;

export function validateContact(body: unknown): ValidationResult {
  const b = (body ?? {}) as Record<string, unknown>;

  const name = typeof b.name === "string" ? b.name.trim() : "";
  if (!name) {
    return { valid: false, error: "Name is required" };
  }

  const phoneRaw = typeof b.phone === "string" ? b.phone.trim() : "";
  if (!phoneRaw) {
    return { valid: false, error: "Phone is required" };
  }
  if (!PHONE_RE.test(phoneRaw)) {
    return {
      valid: false,
      error: "Phone number may only contain digits, spaces, and + ( ) -",
    };
  }
  // strip formatting, keep digits and a leading "+"
  const phone = phoneRaw.replace(/[^\d+]/g, "");

  const email = typeof b.email === "string" ? b.email.trim() : "";
  if (!email) {
    return { valid: false, error: "Email is required" };
  }
  if (!EMAIL_RE.test(email)) {
    return { valid: false, error: "Email address is not valid" };
  }

  const address = typeof b.address === "string" ? b.address.trim() : "";
  if (!address) {
    return { valid: false, error: "Address is required" };
  }

  return {
    valid: true,
    data: { name, phone, email, address },
  };
}
