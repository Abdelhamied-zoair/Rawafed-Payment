// Who may open which page and who may manage which account. The database and the
// server functions enforce the same rules; this file drives menus and route guards.
import { ROLES, type Role } from "./rawafed";

export type PageKey =
  | "home"
  | "newRequest"
  | "newSupplier"
  | "requests"
  | "suppliers"
  | "reports"
  | "history"
  | "settings"
  | "users";

const MANAGERS: readonly Role[] = ["admin", "superuser"];

export const PAGE_ROLES: Record<PageKey, readonly Role[]> = {
  home: MANAGERS,
  newRequest: ["user", "admin", "superuser"],
  newSupplier: MANAGERS,
  requests: ROLES,
  suppliers: MANAGERS,
  reports: MANAGERS,
  history: MANAGERS,
  settings: MANAGERS,
  users: MANAGERS,
};

export const isManager = (role: Role) => MANAGERS.includes(role);
export const canReview = (role: Role) => isManager(role) || role === "approver";
export const canOpen = (role: Role, page: PageKey) => PAGE_ROLES[page].includes(role);
export const landingFor = (role: Role): "/home" | "/requests" =>
  isManager(role) ? "/home" : "/requests";

/** Roles an account creator may hand out. Only managers create accounts at all. */
export function assignableRoles(actor: Role): Role[] {
  if (actor === "superuser") return [...ROLES];
  if (actor === "admin") return ["user", "approver"];
  return [];
}

export function canManageTarget(actor: Role, target: Role): boolean {
  if (actor === "superuser") return true;
  return actor === "admin" && (target === "user" || target === "approver");
}

export interface AccountChange {
  action: "update" | "delete";
  actorId: string;
  actorRole: Role;
  targetId: string;
  targetRole: Role;
  /** Role after an update; ignored for delete. */
  nextRole?: Role;
  /** System admins other than the target. */
  otherSuperusers: number;
}

/** Returns the reason a change is refused, or null when it is allowed. */
export function accountChangeError(c: AccountChange): string | null {
  if (!isManager(c.actorRole)) return "إدارة الحسابات متاحة للمدير فقط.";
  if (!canManageTarget(c.actorRole, c.targetRole))
    return "لا يمكنك تعديل أو حذف حساب المدير أو مدير النظام.";
  const self = c.actorId === c.targetId;
  if (c.action === "delete") {
    if (self) return "لا يمكنك حذف حسابك الحالي.";
    if (c.targetRole === "superuser" && c.otherSuperusers === 0)
      return "يجب الإبقاء على مدير نظام واحد على الأقل.";
    return null;
  }
  const next = c.nextRole ?? c.targetRole;
  if (next !== c.targetRole) {
    if (self) return "لا يمكنك تغيير دور حسابك الحالي.";
    if (!assignableRoles(c.actorRole).includes(next)) return "لا تملك صلاحية منح هذا الدور.";
    if (c.targetRole === "superuser" && c.otherSuperusers === 0)
      return "يجب الإبقاء على مدير نظام واحد على الأقل.";
  }
  return null;
}
