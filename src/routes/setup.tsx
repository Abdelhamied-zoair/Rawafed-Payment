import { createFileRoute, redirect, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { CircleAlert, ShieldCheck } from "lucide-react";
import { useState, type FormEvent } from "react";

import { AuthLayout } from "@/components/rawafed/auth-layout";
import { Field, Spinner } from "@/components/rawafed/ui";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { supabase } from "@/integrations/supabase/client";
import { hasErrors, validateAccount, type Errors } from "@/lib/rawafed";
import { getSetupState, setupFirstAdmin } from "@/lib/users.functions";

// One-time page: creates the first system admin. It closes itself once that account exists.
export const Route = createFileRoute("/setup")({
  loader: async () => {
    const state = await getSetupState();
    if (!state.needsSetup) throw redirect({ to: "/auth" });
    return state;
  },
  head: () => ({
    meta: [
      { title: "إعداد مدير النظام · روافد | Rawafed" },
      { name: "description", content: "إنشاء حساب مدير النظام الأول في روافد." },
      { property: "og:title", content: "إعداد مدير النظام · روافد | Rawafed" },
      { property: "og:description", content: "إنشاء حساب مدير النظام الأول في روافد." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: SetupPage,
});

function SetupPage() {
  const navigate = useNavigate();
  const setup = useServerFn(setupFirstAdmin);
  const [form, setForm] = useState({ name: "", email: "", password: "", confirm: "" });
  const [errors, setErrors] = useState<Errors>({});
  const [alert, setAlert] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const set = (key: keyof typeof form) => (e: { target: { value: string } }) =>
    setForm((f) => ({ ...f, [key]: e.target.value }));

  async function submit(e: FormEvent) {
    e.preventDefault();
    setAlert(null);
    const next = validateAccount({ ...form, role: "superuser", supplierId: null }, { passwordRequired: true });
    if (!next["password"] && form.confirm !== form.password) next["confirm"] = "كلمتا المرور غير متطابقتين";
    setErrors(next);
    if (hasErrors(next)) return;

    setBusy(true);
    const email = form.email.trim().toLowerCase();
    try {
      const result = await setup({ data: { name: form.name.trim(), email, password: form.password } });
      if (!result.ok) {
        setAlert(result.error);
        if (result.field) setErrors({ [result.field]: result.error });
        return;
      }
      const { error } = await supabase.auth.signInWithPassword({ email, password: form.password });
      await navigate({ to: error ? "/auth" : "/home", replace: true });
    } catch {
      setAlert("تعذّر إنشاء الحساب، حاول مرة أخرى.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthLayout>
      <form onSubmit={submit} noValidate className="w-full max-w-md rounded-2xl border bg-card p-8 shadow-panel">
        <h1 className="text-2xl font-extrabold">إعداد مدير النظام</h1>
        <p className="mt-1 mb-6 text-sm text-muted-foreground">
          هذه الخطوة تتم مرة واحدة فقط. بعدها أنت من ينشئ حسابات باقي المستخدمين ويحدد أدوارهم.
        </p>
        {alert ? (
          <div role="alert" className="mb-5 flex items-start gap-2.5 rounded-lg bg-danger-soft p-3 text-sm text-danger">
            <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            <p>{alert}</p>
          </div>
        ) : null}
        <div className="grid gap-4">
          <Field id="name" label="الاسم" required error={errors["name"]}>
            <Input id="name" maxLength={60} value={form.name} onChange={set("name")} autoComplete="name" />
          </Field>
          <Field id="email" label="البريد الإلكتروني" required error={errors["email"]}>
            <Input id="email" type="email" className="ltr text-end" value={form.email} onChange={set("email")} autoComplete="username" />
          </Field>
          <Field id="password" label="كلمة المرور" required error={errors["password"]} hint="8 أحرف على الأقل">
            <Input id="password" type="password" className="ltr text-end" value={form.password} onChange={set("password")} autoComplete="new-password" />
          </Field>
          <Field id="confirm" label="تأكيد كلمة المرور" required error={errors["confirm"]}>
            <Input id="confirm" type="password" className="ltr text-end" value={form.confirm} onChange={set("confirm")} autoComplete="new-password" />
          </Field>
          <Button type="submit" size="lg" className="w-full" disabled={busy}>
            {busy ? <Spinner /> : <ShieldCheck />} {busy ? "جارٍ الإنشاء…" : "إنشاء حساب مدير النظام"}
          </Button>
        </div>
      </form>
    </AuthLayout>
  );
}
