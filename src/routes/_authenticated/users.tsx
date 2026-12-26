import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, useRouter } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import type { LucideIcon } from "lucide-react";
import { Pencil, Save, ShieldCheck, Trash2, User, UserCheck, UserPlus, Users } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { SupplierPicker } from "@/components/rawafed/supplier-picker";
import { ConfirmDialog, EmptyState, Field, PageHead, Panel, Pill, RoleBadge, Spinner, toneClass, UserAvatar, type Tone } from "@/components/rawafed/ui";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useMe } from "@/hooks/use-me";
import { useSettings } from "@/hooks/use-settings";
import { accountChangeError, assignableRoles, canManageTarget } from "@/lib/access";
import { requirePage } from "@/lib/guard";
import { usersQuery, type UserRow } from "@/lib/queries";
import { hasErrors, isRole, MIN_PASSWORD_LENGTH, ROLE_LABELS, ROLES, validateAccount, type Errors, type Role } from "@/lib/rawafed";
import { createUser, deleteUser, updateUser } from "@/lib/users.functions";

export const Route = createFileRoute("/_authenticated/users")({
  beforeLoad: ({ context }) => requirePage(context.me.role, "users"),
  loader: ({ context }) => context.queryClient.ensureQueryData(usersQuery),
  head: () => ({ meta: [{ title: "المستخدمون · روافد | Rawafed" }] }),
  component: UsersPage,
});

const ROLE_ICONS: Record<Role, LucideIcon> = { superuser: ShieldCheck, admin: ShieldCheck, approver: UserCheck, user: User };
const ROLE_TONES: Record<Role, Tone> = { superuser: "purple", admin: "primary", approver: "teal", user: "warn" };

function UsersPage() {
  const me = useMe();
  const { date } = useSettings();
  const queryClient = useQueryClient();
  const router = useRouter();
  const { data: users } = useSuspenseQuery(usersQuery);
  const remove = useServerFn(deleteUser);
  const [q, setQ] = useState("");
  const [editing, setEditing] = useState<UserRow | "new" | null>(null);
  const [deleting, setDeleting] = useState<UserRow | null>(null);

  const superusers = users.filter((u) => u.role === "superuser").length;
  const needle = q.trim().toLowerCase();
  const rows = users.filter((u) => !needle || `${u.name} ${u.email}`.toLowerCase().includes(needle));

  const refresh = async (touchedSelf: boolean) => {
    await queryClient.invalidateQueries({ queryKey: ["users"] });
    void queryClient.invalidateQueries({ queryKey: ["activity"] });
    if (touchedSelf) {
      await queryClient.invalidateQueries({ queryKey: ["me"] });
      await router.invalidate();
    }
  };

  const del = useMutation({
    mutationFn: (id: string) => remove({ data: { id } }),
    onSuccess: async (result) => {
      if (!result.ok) return void toast.error(result.error);
      toast.success("تم حذف المستخدم.");
      await refresh(false);
    },
    onError: () => toast.error("تعذّر حذف المستخدم."),
  });

  return (
    <>
      <PageHead eyebrow="الإدارة" title="إدارة المستخدمين" subtitle="أنشئ الحسابات بالبريد وكلمة المرور، وحدد دور كل مستخدم واربط حساب المورد بسجله.">
        <Button onClick={() => setEditing("new")}>
          <UserPlus /> إضافة مستخدم
        </Button>
      </PageHead>

      <section aria-label="ملخص الأدوار" className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        {ROLES.map((r) => {
          const Icon = ROLE_ICONS[r];
          return (
            <article key={r} className="rounded-xl border bg-card p-4 shadow-panel">
              <span className={`mb-3 inline-flex size-10 items-center justify-center rounded-lg ${toneClass(ROLE_TONES[r])}`}>
                <Icon className="size-5" aria-hidden="true" />
              </span>
              <p className="text-xs font-semibold text-muted-foreground">{ROLE_LABELS[r]}</p>
              <p className="text-2xl font-extrabold tabular-nums">{users.filter((u) => u.role === r).length}</p>
              <p className="text-xs text-muted-foreground">حساب</p>
            </article>
          );
        })}
      </section>

      <Panel
        className="mt-5"
        title="المستخدمون"
        icon={Users}
        subtitle={`${users.length} حساب مسجل`}
        flush
        action={<Input className="w-full sm:w-64" value={q} onChange={(e) => setQ(e.target.value)} placeholder="بحث بالاسم أو البريد" aria-label="بحث في المستخدمين" />}
      >
        {rows.length === 0 ? (
          <EmptyState text={needle ? "لا يوجد مستخدمون مطابقون للبحث." : "لا يوجد مستخدمون بعد."} icon={Users} />
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="text-start">المستخدم</TableHead>
                <TableHead className="text-start">الدور</TableHead>
                <TableHead className="text-start">المورد المرتبط</TableHead>
                <TableHead className="hidden text-start md:table-cell">تاريخ الإضافة</TableHead>
                <TableHead className="text-start">إجراءات</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((u) => {
                const self = u.id === me.id;
                const manageable = canManageTarget(me.role, u.role);
                const deleteRefusal = accountChangeError({
                  action: "delete",
                  actorId: me.id,
                  actorRole: me.role,
                  targetId: u.id,
                  targetRole: u.role,
                  otherSuperusers: superusers - (u.role === "superuser" ? 1 : 0),
                });
                return (
                  <TableRow key={u.id}>
                    <TableCell>
                      <div className="flex items-center gap-3">
                        <UserAvatar name={u.name} />
                        <span className="grid min-w-0">
                          <strong className="flex items-center gap-2">
                            {u.name} {self ? <Pill tone="primary">أنت</Pill> : null}
                          </strong>
                          <small className="ltr text-end text-muted-foreground">{u.email}</small>
                        </span>
                      </div>
                    </TableCell>
                    <TableCell>
                      <RoleBadge role={u.role} />
                    </TableCell>
                    <TableCell>{u.supplierName ?? "—"}</TableCell>
                    <TableCell className="hidden tabular-nums md:table-cell">{date(u.createdAt)}</TableCell>
                    <TableCell>
                      {manageable ? (
                        <span className="flex gap-1.5">
                          <Button variant="outline" size="sm" onClick={() => setEditing(u)} aria-label={`تعديل ${u.name}`}>
                            <Pencil /> <span className="hidden md:inline">تعديل</span>
                          </Button>
                          <Button variant="destructive" size="sm" disabled={deleteRefusal !== null} title={deleteRefusal ?? "حذف"} aria-label={`حذف ${u.name}`} onClick={() => setDeleting(u)}>
                            <Trash2 />
                          </Button>
                        </span>
                      ) : (
                        <span className="text-xs text-muted-foreground">إدارة مدير النظام محمية</span>
                      )}
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        )}
      </Panel>

      {editing ? (
        <UserDialog
          user={editing === "new" ? null : editing}
          onClose={() => setEditing(null)}
          onSaved={(touchedSelf) => {
            setEditing(null);
            void refresh(touchedSelf);
          }}
        />
      ) : null}

      <ConfirmDialog
        open={deleting !== null}
        onOpenChange={(open) => !open && setDeleting(null)}
        title="حذف المستخدم"
        message={deleting ? `هل تريد حذف حساب "${deleting.name}" (${deleting.email})؟ لن يستطيع الدخول بعد ذلك.` : ""}
        confirmLabel="حذف"
        danger
        onConfirm={() => deleting && del.mutate(deleting.id)}
      />
    </>
  );
}

function UserDialog(props: { user: UserRow | null; onClose: () => void; onSaved: (touchedSelf: boolean) => void }) {
  const me = useMe();
  const create = useServerFn(createUser);
  const update = useServerFn(updateUser);
  const u = props.user;
  const isEdit = u !== null;
  const self = u?.id === me.id;

  const [form, setForm] = useState({ name: u?.name ?? "", email: u?.email ?? "", password: "", role: (u?.role ?? "user") as string });
  const [supplier, setSupplier] = useState<{ id: string; supplier_name: string } | null>(
    u?.supplierId ? { id: u.supplierId, supplier_name: u.supplierName ?? "" } : null,
  );
  const [errors, setErrors] = useState<Errors>({});
  const [busy, setBusy] = useState(false);

  const allowed = assignableRoles(me.role);
  const roleOptions = u && !allowed.includes(u.role) ? [...allowed, u.role] : allowed;

  async function save() {
    const supplierId = form.role === "user" ? (supplier?.id ?? null) : null;
    const next = validateAccount({ ...form, supplierId }, { passwordRequired: !isEdit });
    setErrors(next);
    if (hasErrors(next) || !isRole(form.role)) return;
    setBusy(true);
    try {
      const base = { name: form.name.trim(), email: form.email.trim().toLowerCase(), role: form.role, supplierId };
      const result = u
        ? await update({ data: { ...base, id: u.id, password: form.password || null } })
        : await create({ data: { ...base, password: form.password } });
      if (!result.ok) {
        if (result.field) setErrors({ [result.field]: result.error });
        toast.error(result.error);
        return;
      }
      toast.success(isEdit ? "تم حفظ تعديلات المستخدم." : "تمت إضافة المستخدم. يستطيع الآن الدخول بالبريد وكلمة المرور.");
      props.onSaved(self);
    } catch {
      toast.error("تعذّر حفظ الحساب، حاول مرة أخرى.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open onOpenChange={(open) => !open && props.onClose()}>
      <DialogContent>
        <DialogHeader className="sm:text-start">
          <DialogTitle>{isEdit ? "تعديل المستخدم" : "إضافة مستخدم"}</DialogTitle>
          <DialogDescription>
            {isEdit ? "تحديث بيانات الحساب ودوره، أو تعيين كلمة مرور جديدة." : "أدخل بريد المستخدم وحدد له كلمة مرور يدخل بها."}
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-4">
          <Field id="mName" label="الاسم" required error={errors["name"]}>
            <Input id="mName" maxLength={60} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="اسم المستخدم" />
          </Field>
          <Field id="mEmail" label="البريد الإلكتروني" required error={errors["email"]}>
            <Input id="mEmail" type="email" maxLength={120} className="ltr text-end" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} placeholder="user@company.com" autoComplete="off" />
          </Field>
          <Field
            id="mPassword"
            label={isEdit ? "كلمة مرور جديدة" : "كلمة المرور"}
            required={!isEdit}
            error={errors["password"]}
            hint={isEdit ? "اتركها فارغة للإبقاء على كلمة المرور الحالية." : `${MIN_PASSWORD_LENGTH} أحرف على الأقل. سلّمها للمستخدم ليدخل بها.`}
          >
            <Input id="mPassword" type="text" maxLength={72} className="ltr text-end font-mono" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} autoComplete="off" />
          </Field>
          <Field id="mRole" label="الدور" required error={errors["role"]} {...(self ? { hint: "لا يمكنك تغيير دور حسابك الحالي." } : {})}>
            <Select value={form.role} onValueChange={(v) => setForm({ ...form, role: v })} disabled={self}>
              <SelectTrigger id="mRole">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {roleOptions.map((r) => (
                  <SelectItem key={r} value={r}>
                    {ROLE_LABELS[r]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
          {form.role === "user" ? (
            <Field id="mSupplier" label="المورد المرتبط بالحساب" required error={errors["supplierId"]} hint="يرى هذا الحساب طلبات هذا المورد فقط وينشئ الطلبات باسمه.">
              <SupplierPicker id="mSupplier" selected={supplier} onSelect={setSupplier} invalid={Boolean(errors["supplierId"])} />
            </Field>
          ) : null}
        </div>
        <DialogFooter className="gap-2 sm:justify-start sm:space-x-0">
          <Button onClick={() => void save()} disabled={busy}>
            {busy ? <Spinner /> : <Save />} {isEdit ? "حفظ التعديلات" : "إضافة المستخدم"}
          </Button>
          <Button variant="outline" onClick={props.onClose}>
            إلغاء
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
