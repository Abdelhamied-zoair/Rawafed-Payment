import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { CircleAlert, Eye, EyeOff, Info, LogIn } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";

import { AuthLayout } from "@/components/rawafed/auth-layout";
import { Field, Spinner } from "@/components/rawafed/ui";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { supabase } from "@/integrations/supabase/client";
import { landingFor } from "@/lib/access";
import { meQuery } from "@/lib/queries";
import { validateEmail, type Errors } from "@/lib/rawafed";
import { getSetupState } from "@/lib/users.functions";

export const Route = createFileRoute("/auth")({
  loader: () => getSetupState(),
  head: () => ({
    meta: [
      { title: "تسجيل الدخول · روافد | Rawafed" },
      { name: "description", content: "تسجيل الدخول إلى نظام روافد لإدارة طلبات المدفوعات والموردين." },
      { property: "og:title", content: "تسجيل الدخول · روافد | Rawafed" },
      { property: "og:description", content: "تسجيل الدخول إلى نظام روافد لإدارة طلبات المدفوعات والموردين." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: AuthPage,
});

function AuthPage() {
  const { needsSetup } = Route.useLoaderData();
  const { queryClient } = Route.useRouteContext();
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [errors, setErrors] = useState<Errors>({});
  const [alert, setAlert] = useState<{ text: string; info?: boolean } | null>(null);
  const [busy, setBusy] = useState(false);

  // Someone already signed in goes straight to their start page.
  useEffect(() => {
    let cancelled = false;
    void supabase.auth.getSession().then(async ({ data }) => {
      const id = data.session?.user.id;
      if (!id || cancelled) return;
      const me = await queryClient.fetchQuery(meQuery(id)).catch(() => null);
      if (me && !cancelled) void navigate({ to: landingFor(me.role), replace: true });
    });
    return () => {
      cancelled = true;
    };
  }, [navigate, queryClient]);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setAlert(null);
    const next: Errors = {};
    if (!email.trim()) next["email"] = "البريد الإلكتروني مطلوب";
    else if (!validateEmail(email)) next["email"] = "صيغة البريد الإلكتروني غير صحيحة";
    if (!password) next["password"] = "كلمة المرور مطلوبة";
    setErrors(next);
    if (Object.keys(next).length > 0) return;

    setBusy(true);
    const { data, error } = await supabase.auth.signInWithPassword({ email: email.trim().toLowerCase(), password });
    if (error || !data.user) {
      setBusy(false);
      setAlert({ text: "البريد الإلكتروني أو كلمة المرور غير صحيحة. إن لم يكن لديك حساب، اطلب من مدير النظام إنشاءه." });
      return;
    }
    const me = await queryClient.fetchQuery(meQuery(data.user.id)).catch(() => null);
    if (!me) {
      await supabase.auth.signOut();
      setBusy(false);
      setAlert({ text: "هذا الحساب غير مفعّل في النظام. تواصل مع مدير النظام." });
      return;
    }
    void supabase.rpc("log_login");
    await navigate({ to: landingFor(me.role), replace: true });
  }

  return (
    <AuthLayout>
      <form onSubmit={submit} noValidate className="w-full max-w-md rounded-2xl border bg-card p-8 shadow-panel">
        <h1 className="text-2xl font-extrabold">تسجيل الدخول</h1>
        <p className="mt-1 mb-6 text-sm text-muted-foreground">أدخل بياناتك للمتابعة إلى الصفحات المتاحة لحسابك</p>

        {needsSetup ? (
          <div className="mb-5 flex items-start gap-2.5 rounded-lg bg-info-soft p-3 text-sm text-info">
            <Info className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            <p>
              لا يوجد مدير للنظام بعد.{" "}
              <Link to="/setup" className="font-bold underline">
                أنشئ حساب مدير النظام
              </Link>{" "}
              أولًا.
            </p>
          </div>
        ) : null}
        {alert ? (
          <div
            role="alert"
            className={`mb-5 flex items-start gap-2.5 rounded-lg p-3 text-sm ${alert.info ? "bg-info-soft text-info" : "bg-danger-soft text-danger"}`}
          >
            <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            <p>{alert.text}</p>
          </div>
        ) : null}

        <div className="grid gap-4">
          <Field id="email" label="البريد الإلكتروني" error={errors["email"]}>
            <Input
              id="email"
              type="email"
              autoComplete="username"
              placeholder="name@company.com"
              className="ltr text-end"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              aria-invalid={errors["email"] ? true : undefined}
            />
          </Field>
          <Field id="password" label="كلمة المرور" error={errors["password"]}>
            <div className="relative">
              <Input
                id="password"
                type={show ? "text" : "password"}
                autoComplete="current-password"
                placeholder="••••••••"
                className="ltr ps-10 text-end"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                aria-invalid={errors["password"] ? true : undefined}
              />
              <button
                type="button"
                onClick={() => setShow((v) => !v)}
                aria-label={show ? "إخفاء كلمة المرور" : "إظهار كلمة المرور"}
                className="absolute start-2 top-1/2 -translate-y-1/2 rounded p-1 text-muted-foreground hover:text-foreground"
              >
                {show ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
              </button>
            </div>
          </Field>
          <div className="text-end">
            <button
              type="button"
              className="text-sm font-semibold text-primary hover:underline"
              onClick={() => setAlert({ info: true, text: "كلمة المرور يحددها مدير النظام. تواصل معه ليعيّن لك كلمة مرور جديدة." })}
            >
              نسيت كلمة المرور؟
            </button>
          </div>
          <Button type="submit" size="lg" className="w-full" disabled={busy}>
            {busy ? <Spinner /> : <LogIn />} {busy ? "جارٍ تسجيل الدخول…" : "دخول"}
          </Button>
        </div>
        <p className="mt-6 text-center text-xs text-muted-foreground">الحسابات يُنشئها مدير النظام فقط.</p>
      </form>
    </AuthLayout>
  );
}
