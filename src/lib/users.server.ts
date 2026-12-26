// Account management with the privileged backend client. Every caller in
// users.functions.ts checks the signed-in person's role before reaching these.
import { supabaseAdmin } from "@/integrations/supabase/client.server";

import { accountChangeError, assignableRoles, isManager } from "./access";
import { isRole, ROLE_LABELS, type Role } from "./rawafed";

export type ActionResult = { ok: true } | { ok: false; error: string; field?: string };

export interface Actor {
  id: string;
  email: string;
  role: Role;
}

export interface AccountData {
  name: string;
  email: string;
  password: string;
  role: Role;
  supplierId: string | null;
}

function authFailure(message: string): ActionResult {
  const m = message.toLowerCase();
  if (m.includes("already") || m.includes("registered") || m.includes("duplicate"))
    return { ok: false, error: "البريد الإلكتروني مسجّل بالفعل", field: "email" };
  if (m.includes("password"))
    return { ok: false, error: "كلمة المرور ضعيفة أو غير مقبولة، اختر كلمة أقوى", field: "password" };
  console.error("[users] auth error:", message);
  return { ok: false, error: "تعذّر حفظ الحساب، حاول مرة أخرى." };
}

export async function countSuperusers(excludeId?: string): Promise<number> {
  let q = supabaseAdmin
    .from("user_roles")
    .select("user_id", { count: "exact", head: true })
    .eq("role", "superuser");
  if (excludeId) q = q.neq("user_id", excludeId);
  const { count, error } = await q;
  if (error) throw new Error(error.message);
  return count ?? 0;
}

async function logUserActivity(text: string, actorEmail: string) {
  await supabaseAdmin.from("activity").insert({ type: "user", text, actor: actorEmail });
}

async function insertAccount(d: AccountData): Promise<ActionResult> {
  const { data, error } = await supabaseAdmin.auth.admin.createUser({
    email: d.email,
    password: d.password,
    email_confirm: true,
    user_metadata: { name: d.name },
  });
  if (error || !data.user) return authFailure(error?.message ?? "no user returned");
  const id = data.user.id;
  const profile = await supabaseAdmin.from("profiles").insert({
    id,
    email: d.email,
    name: d.name,
    supplier_id: d.role === "user" ? d.supplierId : null,
  });
  const role = profile.error
    ? profile
    : await supabaseAdmin.from("user_roles").insert({ user_id: id, role: d.role });
  if (profile.error || role.error) {
    console.error("[users] profile/role insert failed:", profile.error ?? role.error);
    await supabaseAdmin.auth.admin.deleteUser(id);
    return { ok: false, error: "تعذّر حفظ بيانات الحساب، حاول مرة أخرى." };
  }
  return { ok: true };
}

/** Creates the very first system admin; refused once one exists. */
export async function createFirstAdmin(d: Omit<AccountData, "role" | "supplierId">): Promise<ActionResult> {
  if ((await countSuperusers()) > 0)
    return { ok: false, error: "تم إعداد مدير النظام من قبل. سجّل الدخول بحسابه." };
  const result = await insertAccount({ ...d, role: "superuser", supplierId: null });
  if (result.ok) await logUserActivity(`إنشاء حساب مدير النظام: ${d.name}`, d.email);
  return result;
}

export async function createAccount(actor: Actor, d: AccountData): Promise<ActionResult> {
  if (!isManager(actor.role)) return { ok: false, error: "إنشاء الحسابات متاح للمدير فقط." };
  if (!assignableRoles(actor.role).includes(d.role))
    return { ok: false, error: "لا تملك صلاحية منح هذا الدور.", field: "role" };
  if (d.role === "user" && !d.supplierId)
    return { ok: false, error: "اختر المورد الذي يمثله هذا الحساب", field: "supplierId" };
  const result = await insertAccount(d);
  if (!result.ok) return result;
  await logUserActivity(`إضافة مستخدم: ${d.name} (${ROLE_LABELS[d.role]})`, actor.email);
  const { data: managers } = await supabaseAdmin
    .from("user_roles")
    .select("user_id")
    .in("role", ["admin", "superuser"])
    .neq("user_id", actor.id);
  if (managers && managers.length > 0) {
    await supabaseAdmin.from("notifications").insert(
      managers.map((m) => ({ title: `مستخدم جديد: ${d.name}`, from_name: actor.email, to_user_id: m.user_id })),
    );
  }
  return { ok: true };
}

async function loadTarget(id: string): Promise<{ name: string; role: Role } | null> {
  const [{ data: profile }, { data: role }] = await Promise.all([
    supabaseAdmin.from("profiles").select("name").eq("id", id).maybeSingle(),
    supabaseAdmin.from("user_roles").select("role").eq("user_id", id).maybeSingle(),
  ]);
  if (!profile || !role || !isRole(role.role)) return null;
  return { name: profile.name, role: role.role };
}

export async function updateAccount(
  actor: Actor,
  id: string,
  d: Omit<AccountData, "password"> & { password: string | null },
): Promise<ActionResult> {
  const target = await loadTarget(id);
  if (!target) return { ok: false, error: "الحساب غير موجود." };
  const refusal = accountChangeError({
    action: "update",
    actorId: actor.id,
    actorRole: actor.role,
    targetId: id,
    targetRole: target.role,
    nextRole: d.role,
    otherSuperusers: await countSuperusers(id),
  });
  if (refusal) return { ok: false, error: refusal, field: "role" };
  if (d.role === "user" && !d.supplierId)
    return { ok: false, error: "اختر المورد الذي يمثله هذا الحساب", field: "supplierId" };

  const { error } = await supabaseAdmin.auth.admin.updateUserById(id, {
    email: d.email,
    email_confirm: true,
    user_metadata: { name: d.name },
    ...(d.password ? { password: d.password } : {}),
  });
  if (error) return authFailure(error.message);
  const profile = await supabaseAdmin
    .from("profiles")
    .update({ email: d.email, name: d.name, supplier_id: d.role === "user" ? d.supplierId : null })
    .eq("id", id);
  const role = await supabaseAdmin.from("user_roles").update({ role: d.role }).eq("user_id", id);
  if (profile.error || role.error) {
    console.error("[users] update failed:", profile.error ?? role.error);
    return { ok: false, error: "تعذّر حفظ التعديلات، حاول مرة أخرى." };
  }
  await logUserActivity(`تعديل مستخدم: ${d.name} (${ROLE_LABELS[d.role]})`, actor.email);
  return { ok: true };
}

export async function deleteAccount(actor: Actor, id: string): Promise<ActionResult> {
  const target = await loadTarget(id);
  if (!target) return { ok: false, error: "الحساب غير موجود." };
  const refusal = accountChangeError({
    action: "delete",
    actorId: actor.id,
    actorRole: actor.role,
    targetId: id,
    targetRole: target.role,
    otherSuperusers: await countSuperusers(id),
  });
  if (refusal) return { ok: false, error: refusal };
  const { error } = await supabaseAdmin.auth.admin.deleteUser(id);
  if (error) {
    console.error("[users] delete failed:", error.message);
    return { ok: false, error: "تعذّر حذف الحساب، حاول مرة أخرى." };
  }
  await logUserActivity(`حذف مستخدم: ${target.name}`, actor.email);
  return { ok: true };
}

export async function renameSelf(actor: Actor, name: string): Promise<ActionResult> {
  const { error } = await supabaseAdmin.from("profiles").update({ name }).eq("id", actor.id);
  if (error) return { ok: false, error: "تعذّر حفظ الاسم، حاول مرة أخرى." };
  await supabaseAdmin.auth.admin.updateUserById(actor.id, { user_metadata: { name } });
  await logUserActivity("تحديث بيانات الحساب", actor.email);
  return { ok: true };
}
