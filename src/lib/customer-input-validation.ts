export type CustomerInputField =
  | "customerName" | "email" | "phone" | "addressLine1"
  | "addressLine2" | "city" | "state" | "postalCode";

export type CustomerInputValues = Partial<Record<CustomerInputField, unknown>>;
export type CustomerInputErrors = Partial<Record<CustomerInputField, string>>;

const limits: Record<CustomerInputField, number> = {
  customerName: 100, email: 254, phone: 20, addressLine1: 180,
  addressLine2: 180, city: 80, state: 80, postalCode: 6,
};

function text(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

/**
 * Lado currently accepts Indian delivery addresses. Accept common human
 * formatting, but require a 10-digit Indian mobile number beginning 6–9.
 * This is format validation, not proof of ownership or SMS verification.
 */
export function normalizeIndianMobile(value: unknown): string | null {
  const raw = text(value);
  if (!raw || raw.length > 20 || !/^[+0-9()\s.-]+$/.test(raw)) return null;
  const digits = raw.replace(/\D/g, "");
  let national = digits;
  if (digits.length === 12 && digits.startsWith("91")) national = digits.slice(2);
  else if (digits.length === 11 && digits.startsWith("0")) national = digits.slice(1);
  if (!/^[6-9]\d{9}$/.test(national)) return null;
  return national;
}

export function validateCustomerName(value: unknown): string | null {
  const name = text(value);
  if (!name) return "Please enter your full name.";
  if (name.length > limits.customerName) return "Name must be 100 characters or fewer.";
  if (!/^[\p{L}\p{M}][\p{L}\p{M}\s.'’-]*$/u.test(name)) return "Please enter a valid name using letters.";
  if (!/[\p{L}\p{M}]/u.test(name)) return "Please enter a valid name.";
  return null;
}

export function validateEmail(value: unknown): string | null {
  const email = text(value);
  if (!email) return "Please enter your email address.";
  if (email.length > limits.email) return "Email must be 254 characters or fewer.";
  if (!/^[A-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[A-Z0-9](?:[A-Z0-9-]{0,61}[A-Z0-9])?(?:\.[A-Z0-9](?:[A-Z0-9-]{0,61}[A-Z0-9])?)+$/i.test(email) || email.split("@")[0].startsWith(".") || email.split("@")[0].endsWith(".") || email.split("@")[0].includes("..")) {
    return "Please enter a valid email address.";
  }
  return null;
}

export function validatePostalCode(value: unknown): string | null {
  const pin = text(value);
  if (!/^[1-9]\d{5}$/.test(pin)) return "Enter a valid 6-digit Indian PIN code.";
  return null;
}

export function validateCustomerInputs(values: CustomerInputValues): CustomerInputErrors {
  const errors: CustomerInputErrors = {};
  const nameError = validateCustomerName(values.customerName);
  const emailError = validateEmail(values.email);
  const phoneError = normalizeIndianMobile(values.phone) ? null : "Enter a valid 10-digit Indian mobile number.";
  const pinError = validatePostalCode(values.postalCode);
  if (nameError) errors.customerName = nameError;
  if (emailError) errors.email = emailError;
  if (phoneError) errors.phone = phoneError;
  if (pinError) errors.postalCode = pinError;

  for (const field of ["addressLine1", "city", "state"] as const) {
    const value = text(values[field]);
    if (!value) errors[field] = "This field is required.";
    else if (value.length > limits[field]) errors[field] = `Must be ${limits[field]} characters or fewer.`;
    else if (/[<>\u0000-\u001F]/.test(value)) errors[field] = "Please remove unsupported characters.";
  }
  const line2 = text(values.addressLine2);
  if (line2.length > limits.addressLine2) errors.addressLine2 = "Address line 2 must be 180 characters or fewer.";
  else if (/[<>\u0000-\u001F]/.test(line2)) errors.addressLine2 = "Please remove unsupported characters.";
  return errors;
}

export function hasCustomerInputErrors(errors: CustomerInputErrors): boolean {
  return Object.keys(errors).length > 0;
}
