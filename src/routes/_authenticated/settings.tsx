import { useMutation, useQueryClient } from "@tanstack/react-query";
import { createFileRoute, useRouter } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { KeyRound, Save, ShieldCheck, SlidersHorizontal, UserCog } from "lucide-react";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";

import { Field, PageHead, Panel, RoleBadge, UserAvatar } from "@/components/rawafed/ui";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { useMe } from "@/hooks/use-me";
import { useSettings } from "@/hooks/use-settings";
import { useTheme } from "@/hooks/use-theme";
import { supabase } from "@/integrations/supabase/client";
import { requirePage } from "@/lib/guard";
import { CURRENCIES, DATE_FORMATS, MIN_PASSWORD_LENGTH, ROLE_LABELS, type Errors, type Role } from "@/lib/rawafed";
import { updateMyName } from "@/lib/users.functions";

export const Route = createFileRoute("/_authenticated/settings")({
  beforeLoad: ({ context }) => requirePage(context.me.role, "settings"),
  head: () => ({ meta: [{ title: "الإعدادات · روافد | Rawafed" }] }),
  component: SettingsPage,
});

// Reference only: what each role can do. The rules themselves live in the database.
const PERMISSIONS: { title: string; items: { label: string; roles: Role[] }[] }[] = [
  {
    title: "المدفوعات",
    items: [
      { label: "عرض المدفوعات", roles: ["superuser", "admin", "approver", "user"] },
      { label: "إضافة طلبات دفعة", roles: ["superuser", "admin", "user"] },
      { label: "اعتماد أو رفض أو تأجيل الطلبات", roles: ["superuser", "admin", "approver"] },
      { label: "طلب تنبيه أو استعجال", roles: ["user"] },
    ],
  },
  {
    title: "الموردون",
    items: [
      { label: "عرض الموردين", roles: ["superuser", "admin"] },
      { label: "إضافة الموردين", roles: ["superuser", "admin"] },
    ],
  },
  {
    title: "التقارير والإدارة",
    items: [
      { label: "عرض التقارير وسجل النشاط", roles: ["superuser", "admin"] },
      { label: "إنشاء حسابات المورد ومعتمد الدفعات", roles: ["superuser", "admin"] },
      { label: "إنشاء وتعديل حسابات المديرين", roles: ["superuser"] },
    ],
  },
];

function SettingsPage() {
  const me = useMe();
  const { settings } = useSettings();
  const { dark, setDark } = useTheme();
  const queryClient = useQueryClient();
  const router = useRouter();
  const rename = useServerFn(updateMyName);

  const [name, setName] = useState(me.name);
  const [prefs, setPrefs] = useState({ currency: settings.currency, dateFormat: settings.date_format, items: String(settings.items_per_page) });
  const [pw, setPw] = useState({ current: "", next: "", confirm: "" });
  const [errors, setErrors] = useState<Errors>({});
  const [permRole, setPermRole] = useState<Role>("admin");

  const saveName = useMutation({
    mutationFn: () => rename({ data: { name: name.trim() } }),
    onSuccess: async (result) => {
      if (!result.ok) return void toast.error(result.error);
      toast.success("تم حفظ بيانات الحساب.");
      await queryClient.invalidateQueries({ queryKey: ["me"] });
      await router.invalidate();
    },
    onError: () => toast.error("تعذّر حفظ الاسم."),
  });

  const savePrefs = useMutation({
    mutationFn: async () => {
      const { error } = await supabase
        .from("app_settings")
        .update({ currency: prefs.currency, date_format: prefs.dateFormat, items_per_page: Number(prefs.items) })
        .eq("id", true);
      if (error) throw new Error(error.message);
    },
    onSuccess: () => {
      toast.success("تم حفظ التفضيلات وتطبيقها على كل الصفحات.");
      void queryClient.invalidateQueries({ queryKey: ["settings"] });
    },
    onError: () => toast.error("تعذّر حفظ التفضيلات."),
  });

  const savePassword = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.auth.updateUser({ password: pw.next, current_password: pw.current });
      if (error) throw new Error(error.message);
    },
    onSuccess: () => {
      toast.success("تم تغيير كلمة المرور.");
      setPw({ current: "", next: "", confirm: "" });
    },
    onError: () => {
      setErrors({ current: "تعذّر تغيير كلمة المرور. تأكد من كلمة المرور الحالية." });
    },
  });

  function submitName(e: FormEvent) {
    e.preventDefault();
    if (name.trim().length < 2) return setErrors({ name: "الاسم من حرفين على الأقل" });
    setErrors({});
    saveName.mutate();
  }

  function submitPassword(e: FormEvent) {
    e.preventDefault();
    const next: Errors = {};
    if (!pw.current) next["current"] = "كلمة المرور الحالية مطلوبة";
    if (pw.next.length < MIN_PASSWORD_LENGTH) next["next"] = `كلمة المرور الجديدة من ${MIN_PASSWORD_LENGTH} أحرف على الأقل`;
    if (pw.confirm !== pw.next) next["confirm"] = "كلمتا المرور غير متطابقتين";
    setErrors(next);
    if (Object.keys(next).length === 0) savePassword.mutate();
  }

  return (
    <>
      <PageHead eyebrow="الإدارة" title="الإعدادات" subtitle="بيانات حسابك وتفضيلات النظام." />
      <div className="grid gap-5">
        <Panel title="الحساب" icon={UserCog} subtitle="بيانات حسابك الحالي">
          <div className="mb-5 flex items-center gap-3">
            <UserAvatar name={me.name} className="size-12 text-sm" />
            <div className="min-w-0">
              <p className="font-bold">{me.name}</p>
              <p className="ltr text-end text-xs text-muted-foreground">{me.email}</p>
            </div>
            <RoleBadge role={me.role} />
          </div>
          <form onSubmit={submitName} className="grid gap-4 md:grid-cols-2">
            <Field id="accName" label="الاسم" error={errors["name"]}>
              <Input id="accName" maxLength={60} value={name} onChange={(e) => setName(e.target.value)} />
            </Field>
            <Field id="accEmail" label="البريد الإلكتروني" hint="البريد هو اسم الدخول؛ يُغيَّر من صفحة المستخدمين.">
              <Input id="accEmail" className="ltr text-end" value={me.email} readOnly disabled />
            </Field>
            <div className="md:col-span-2">
              <Button type="submit" disabled={saveName.isPending}>
                <Save /> حفظ بيانات الحساب
              </Button>
            </div>
          </form>
        </Panel>

        <Panel title="التفضيلات العامة" icon={SlidersHorizontal} subtitle="العملة وتنسيقات العرض لكل المستخدمين">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              savePrefs.mutate();
            }}
            className="grid gap-4 md:grid-cols-2 xl:grid-cols-4"
          >
            <Field id="prefCurrency" label="العملة">
              <Select value={prefs.currency} onValueChange={(v) => setPrefs({ ...prefs, currency: v })}>
                <SelectTrigger id="prefCurrency">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {Object.entries(CURRENCIES).map(([code, c]) => (
                    <SelectItem key={code} value={code}>
                      {c.label} ({code})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
            <Field id="prefDateFormat" label="تنسيق التاريخ">
              <Select value={prefs.dateFormat} onValueChange={(v) => setPrefs({ ...prefs, dateFormat: v })}>
                <SelectTrigger id="prefDateFormat">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {DATE_FORMATS.map((f) => (
                    <SelectItem key={f} value={f}>
                      {f.toUpperCase()}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
            <Field id="prefItems" label="عدد الصفوف في الصفحة">
              <Select value={prefs.items} onValueChange={(v) => setPrefs({ ...prefs, items: v })}>
                <SelectTrigger id="prefItems">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {["10", "20", "50", "100"].map((n) => (
                    <SelectItem key={n} value={n}>
                      {n}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
            <Field id="prefDarkMode" label="الوضع الداكن" hint="لهذا الجهاز فقط">
              <div className="flex h-9 items-center gap-2">
                <Switch id="prefDarkMode" checked={dark} onCheckedChange={setDark} />
                <span className="text-sm">تفعيل</span>
              </div>
            </Field>
            <div className="md:col-span-2 xl:col-span-4">
              <Button type="submit" disabled={savePrefs.isPending}>
                <Save /> حفظ التفضيلات
              </Button>
            </div>
          </form>
        </Panel>

        <Panel title="تغيير كلمة المرور" icon={KeyRound} subtitle="كلمة مرور حسابك أنت. كلمات مرور باقي المستخدمين تُغيَّر من صفحة المستخدمين.">
          <form onSubmit={submitPassword} className="grid gap-4 md:grid-cols-3">
            <Field id="pwCurrent" label="كلمة المرور الحالية" error={errors["current"]}>
              <Input id="pwCurrent" type="password" autoComplete="current-password" className="ltr text-end" value={pw.current} onChange={(e) => setPw({ ...pw, current: e.target.value })} />
            </Field>
            <Field id="pwNext" label="كلمة المرور الجديدة" error={errors["next"]}>
              <Input id="pwNext" type="password" autoComplete="new-password" className="ltr text-end" value={pw.next} onChange={(e) => setPw({ ...pw, next: e.target.value })} />
            </Field>
            <Field id="pwConfirm" label="تأكيد كلمة المرور" error={errors["confirm"]}>
              <Input id="pwConfirm" type="password" autoComplete="new-password" className="ltr text-end" value={pw.confirm} onChange={(e) => setPw({ ...pw, confirm: e.target.value })} />
            </Field>
            <div className="md:col-span-3">
              <Button type="submit" disabled={savePassword.isPending}>
                <KeyRound /> تغيير كلمة المرور
              </Button>
            </div>
          </form>
        </Panel>

        <Panel title="صلاحيات الأدوار" icon={ShieldCheck} subtitle="مرجع ثابت للصلاحيات؛ تُدار الحسابات من صفحة المستخدمين.">
          <div role="tablist" aria-label="اختيار الدور" className="mb-4 flex flex-wrap gap-2">
            {(["superuser", "admin", "approver", "user"] as const).map((r) => (
              <Button key={r} role="tab" aria-selected={permRole === r} size="sm" variant={permRole === r ? "default" : "outline"} onClick={() => setPermRole(r)}>
                {ROLE_LABELS[r]}
              </Button>
            ))}
          </div>
          <div className="grid gap-4 md:grid-cols-3">
            {PERMISSIONS.map((g) => (
              <div key={g.title} className="rounded-lg bg-muted p-4">
                <h3 className="mb-3 text-sm font-bold">{g.title}</h3>
                <div className="grid gap-2">
                  {g.items.map((it) => (
                    <label key={it.label} className="flex items-center gap-2 text-sm">
                      <Checkbox checked={it.roles.includes(permRole)} disabled /> {it.label}
                    </label>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </Panel>
      </div>
    </>
  );
}
