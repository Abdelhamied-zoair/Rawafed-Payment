// Pure rules and formatting shared by every page (no browser or server APIs here).

export const ROLES = ["superuser", "admin", "approver", "user"] as const;
export type Role = (typeof ROLES)[number];

export const ROLE_LABELS: Record<Role, string> = {
  superuser: "مدير النظام",
  admin: "مدير",
  approver: "معتمد الدفعات",
  user: "مورد",
};

export const STATUSES = ["pending", "accepted", "cancel"] as const;
export type PaymentStatus = (typeof STATUSES)[number];
export const STATUS_LABELS: Record<PaymentStatus, string> = {
  pending: "معلق",
  accepted: "مكتمل",
  cancel: "مرفوض",
};

export const PAYMENT_TYPES = ["invoice", "advance", "other"] as const;
export type PaymentType = (typeof PAYMENT_TYPES)[number];
export const PAYMENT_TYPE_LABELS: Record<PaymentType, string> = {
  invoice: "فاتورة",
  advance: "تحت الحساب",
  other: "أخرى",
};

export const CURRENCIES: Record<string, { label: string; symbol: string }> = {
  SAR: { label: "ريال سعودي", symbol: "ر.س" },
  EGP: { label: "جنيه مصري", symbol: "ج.م" },
  USD: { label: "دولار أمريكي", symbol: "$" },
  EUR: { label: "يورو", symbol: "€" },
};

export const DATE_FORMATS = ["dd/mm/yyyy", "mm/dd/yyyy", "yyyy-mm-dd"] as const;

export const MIN_PASSWORD_LENGTH = 8;
export const MAX_INVOICE_BYTES = 2 * 1024 * 1024;
export const INVOICE_MIME_TYPES = ["image/png", "image/jpeg", "image/webp", "image/gif"];

export type Errors = Record<string, string>;
export const hasErrors = (errors: Errors) => Object.keys(errors).length > 0;

export function isRole(value: unknown): value is Role {
  return typeof value === "string" && (ROLES as readonly string[]).includes(value);
}
export function isStatus(value: unknown): value is PaymentStatus {
  return typeof value === "string" && (STATUSES as readonly string[]).includes(value);
}
export function isPaymentType(value: unknown): value is PaymentType {
  return typeof value === "string" && (PAYMENT_TYPES as readonly string[]).includes(value);
}

export function validateEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim());
}

export function normalizeIban(value: string): string {
  return value.replace(/[\s-]+/g, "").toUpperCase();
}

/** Pattern only (country code, two check digits, 11 to 30 characters). */
export function isValidIban(value: string): boolean {
  const iban = normalizeIban(value);
  if (iban.length < 15 || iban.length > 34) return false;
  return /^[A-Z]{2}\d{2}[A-Z0-9]{11,30}$/.test(iban);
}

export function isValidPhone(value: string): boolean {
  return /^\+?\d{8,15}$/.test(value.replace(/[\s()\-.]/g, ""));
}

export interface SupplierInput {
  supplierName: string;
  taxNumber: string;
  bankName: string;
  ibanNumber: string;
  supplierEmail: string;
  contactNumber: string;
  supplierAddress: string;
}

export function validateSupplier(d: SupplierInput): Errors {
  const errors: Errors = {};
  const name = d.supplierName.trim();
  if (!name) errors["supplierName"] = "اسم المورد مطلوب";
  else if (name.length < 2) errors["supplierName"] = "الاسم قصير جدًا";

  const tax = d.taxNumber.trim();
  if (!tax) errors["taxNumber"] = "الرقم الضريبي مطلوب";
  else if (!/^[A-Za-z0-9-]{5,20}$/.test(tax))
    errors["taxNumber"] = "الرقم الضريبي غير صالح (5–20 حرفًا أو رقمًا)";

  if (!d.bankName.trim()) errors["bankName"] = "اسم البنك مطلوب";

  const iban = normalizeIban(d.ibanNumber);
  if (!iban) errors["ibanNumber"] = "رقم الآيبان مطلوب";
  else if (!isValidIban(iban))
    errors["ibanNumber"] = "صيغة الآيبان غير صحيحة (مثال: EG380019000500000000263180002)";

  if (d.supplierEmail.trim() && !validateEmail(d.supplierEmail))
    errors["supplierEmail"] = "البريد الإلكتروني غير صحيح";
  if (d.contactNumber.trim() && !isValidPhone(d.contactNumber))
    errors["contactNumber"] = "رقم الاتصال غير صحيح";
  return errors;
}

export interface PaymentInput {
  supplierId: string;
  paymentType: string;
  projectName: string;
  amount: string;
  invoiceNumber: string;
  requestTitle: string;
}

export function validatePayment(
  d: PaymentInput,
  opts: { fileProvided: boolean; detailsVisible: boolean },
): Errors {
  const errors: Errors = {};
  if (!isPaymentType(d.paymentType)) errors["paymentType"] = "اختر نوع الدفعة";
  if (!d.projectName.trim()) errors["projectName"] = "اسم المشروع مطلوب";
  if (!d.supplierId) errors["supplierId"] = "اختر المورد من القائمة";
  const amount = Number(d.amount);
  if (!d.amount.trim() || !Number.isFinite(amount) || amount <= 0)
    errors["amount"] = "أدخل مبلغًا صحيحًا أكبر من صفر";
  if (d.paymentType === "invoice") {
    if (!d.invoiceNumber.trim()) errors["invoiceNumber"] = "رقم الفاتورة مطلوب";
    if (!opts.fileProvided) errors["invoiceImage"] = "صورة الفاتورة مطلوبة";
  }
  if (opts.detailsVisible && !d.requestTitle.trim()) errors["requestTitle"] = "عنوان الطلب مطلوب";
  return errors;
}

export interface AccountInput {
  name: string;
  email: string;
  password: string;
  role: string;
  supplierId: string | null;
}

export function validateAccount(d: AccountInput, opts: { passwordRequired: boolean }): Errors {
  const errors: Errors = {};
  const name = d.name.trim();
  if (!name) errors["name"] = "الاسم مطلوب";
  else if (name.length < 2) errors["name"] = "الاسم قصير جدًا";
  const email = d.email.trim();
  if (!email) errors["email"] = "البريد الإلكتروني مطلوب";
  else if (!validateEmail(email)) errors["email"] = "البريد الإلكتروني غير صحيح";
  if (opts.passwordRequired && !d.password) errors["password"] = "كلمة المرور مطلوبة";
  else if (d.password && d.password.length < MIN_PASSWORD_LENGTH)
    errors["password"] = `كلمة المرور من ${MIN_PASSWORD_LENGTH} أحرف على الأقل`;
  if (!isRole(d.role)) errors["role"] = "اختر الدور";
  else if (d.role === "user" && !d.supplierId)
    errors["supplierId"] = "اختر المورد الذي يمثله هذا الحساب";
  return errors;
}

const pad2 = (n: number) => (n < 10 ? "0" : "") + n;

export function formatMoney(amount: number | string | null | undefined, currency: string): string {
  const meta = CURRENCIES[currency] ?? { label: "ريال سعودي", symbol: "ر.س" };
  let n = Number(amount);
  if (!Number.isFinite(n)) n = 0;
  const text = n.toLocaleString("en-US", {
    minimumFractionDigits: Number.isInteger(n) ? 0 : 2,
    maximumFractionDigits: 2,
  });
  return `${text} ${meta.symbol}`;
}

export function formatDate(iso: string | Date | null | undefined, pattern: string): string {
  if (!iso) return "-";
  const d = iso instanceof Date ? iso : new Date(iso);
  if (Number.isNaN(d.getTime())) return "-";
  const y = String(d.getFullYear());
  const m = pad2(d.getMonth() + 1);
  const day = pad2(d.getDate());
  if (pattern === "mm/dd/yyyy") return `${m}/${day}/${y}`;
  if (pattern === "yyyy-mm-dd") return `${y}-${m}-${day}`;
  return `${day}/${m}/${y}`;
}

export function formatDateTime(iso: string | null | undefined, pattern: string): string {
  if (!iso) return "-";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "-";
  return `${formatDate(d, pattern)} · ${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
}

export function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  const first = parts[0];
  if (!first) return "?";
  const last = parts.length > 1 ? parts[parts.length - 1] : undefined;
  return ((first[0] ?? "") + (last?.[0] ?? "")).toUpperCase();
}

/** Makes free text safe to place inside a database "contains" filter. */
export function cleanSearch(value: string | undefined): string {
  return (value ?? "").replace(/[,()%*\\"']/g, " ").replace(/\s+/g, " ").trim().slice(0, 80);
}
