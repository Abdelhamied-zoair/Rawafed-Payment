import { describe, expect, it } from "vitest";

import { isValidIban, normalizeIban, validateAccount, validatePayment, validateSupplier } from "@/lib/rawafed";

describe("accounts", () => {
  const base = { name: "أحمد", email: "a@b.com", password: "12345678", role: "approver", supplierId: null };

  it("needs an email and a password of at least 8 characters", () => {
    expect(validateAccount(base, { passwordRequired: true })).toEqual({});
    expect(validateAccount({ ...base, password: "1234567" }, { passwordRequired: true })["password"]).toBeDefined();
    expect(validateAccount({ ...base, password: "" }, { passwordRequired: true })["password"]).toBeDefined();
    expect(validateAccount({ ...base, email: "nope" }, { passwordRequired: true })["email"]).toBeDefined();
  });

  it("links a supplier account to a supplier", () => {
    expect(validateAccount({ ...base, role: "user" }, { passwordRequired: true })["supplierId"]).toBeDefined();
    expect(validateAccount({ ...base, role: "user", supplierId: "s1" }, { passwordRequired: true })).toEqual({});
  });
});

describe("suppliers and payments", () => {
  it("checks the IBAN pattern", () => {
    expect(normalizeIban("eg38 0019-0005")).toBe("EG3800190005");
    expect(isValidIban("EG380019000500000000263180002")).toBe(true);
    expect(isValidIban("1234")).toBe(false);
  });

  it("requires name, tax number, bank and IBAN for a supplier", () => {
    const errors = validateSupplier({ supplierName: "", taxNumber: "", bankName: "", ibanNumber: "", supplierEmail: "", contactNumber: "", supplierAddress: "" });
    expect(Object.keys(errors).sort()).toEqual(["bankName", "ibanNumber", "supplierName", "taxNumber"]);
  });

  it("requires an invoice number and image for invoice requests only", () => {
    const d = { supplierId: "s", paymentType: "invoice", projectName: "م", amount: "10", invoiceNumber: "", requestTitle: "" };
    expect(Object.keys(validatePayment(d, { fileProvided: false, detailsVisible: false })).sort()).toEqual(["invoiceImage", "invoiceNumber"]);
    expect(validatePayment({ ...d, paymentType: "advance" }, { fileProvided: false, detailsVisible: false })).toEqual({});
    expect(validatePayment({ ...d, paymentType: "advance", amount: "0" }, { fileProvided: false, detailsVisible: false })["amount"]).toBeDefined();
  });
});
