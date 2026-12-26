import { useQueryClient } from "@tanstack/react-query";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { Save, Truck, UserPlus, X } from "lucide-react";
import { useState, type ChangeEvent, type FormEvent } from "react";
import { toast } from "sonner";

import { Field, PageHead, Panel, Spinner } from "@/components/rawafed/ui";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useMe } from "@/hooks/use-me";
import { supabase } from "@/integrations/supabase/client";
import { requirePage } from "@/lib/guard";
import { hasErrors, normalizeIban, validateSupplier, type Errors, type SupplierInput } from "@/lib/rawafed";

export const Route = createFileRoute("/_authenticated/new-supplier")({
  beforeLoad: ({ context }) => requirePage(context.me.role, "newSupplier"),
  head: () => ({ meta: [{ title: "إضافة مورد · روافد | Rawafed" }] }),
  component: NewSupplierPage,
});

const EMPTY: SupplierInput = {
  supplierName: "",
  taxNumber: "",
  bankName: "",
  ibanNumber: "",
  supplierEmail: "",
  contactNumber: "",
  supplierAddress: "",
};

// The database rejects duplicates; this maps the rejected rule to the field it concerns.
function duplicateError(message: string): Errors {
  if (message.includes("suppliers_name_key")) return { supplierName: "يوجد مورد مسجّل بنفس الاسم" };
  if (message.includes("suppliers_tax_key")) return { taxNumber: "الرقم الضريبي مسجّل لمورد آخر" };
  if (message.includes("suppliers_iban_key")) return { ibanNumber: "رقم الآيبان مسجّل لمورد آخر" };
  return {};
}

function NewSupplierPage() {
  const me = useMe();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [form, setForm] = useState<SupplierInput>(EMPTY);
  const [errors, setErrors] = useState<Errors>({});
  const [busy, setBusy] = useState<"save" | "another" | null>(null);

  const set = (key: keyof SupplierInput) => (e: ChangeEvent<HTMLInputElement>) => {
    setForm((f) => ({ ...f, [key]: e.target.value }));
    setErrors((prev) => {
      const { [key]: _removed, ...rest } = prev;
      return rest;
    });
  };

  async function persist(): Promise<boolean> {
    const next = validateSupplier(form);
    setErrors(next);
    if (hasErrors(next)) {
      toast.error("يرجى تصحيح الحقول المحددة قبل الحفظ.");
      return false;
    }
    const { error } = await supabase.from("suppliers").insert({
      supplier_name: form.supplierName.trim(),
      tax_number: form.taxNumber.trim(),
      bank_name: form.bankName.trim(),
      iban_number: normalizeIban(form.ibanNumber),
      supplier_email: form.supplierEmail.trim(),
      contact_number: form.contactNumber.trim(),
      supplier_address: form.supplierAddress.trim(),
      created_by: me.id,
    });
    if (error) {
      const dup = duplicateError(error.message);
      setErrors(dup);
      toast.error(hasErrors(dup) ? "هذا المورد مسجّل من قبل." : "تعذّر حفظ المورد، حاول مرة أخرى.");
      return false;
    }
    void queryClient.invalidateQueries({ queryKey: ["suppliers"] });
    return true;
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy("save");
    const name = form.supplierName.trim();
    const ok = await persist();
    setBusy(null);
    if (!ok) return;
    toast.success("تم إضافة المورد بنجاح.");
    await navigate({ to: "/suppliers", search: { q: name } });
  }

  async function saveAnother() {
    setBusy("another");
    const name = form.supplierName.trim();
    const ok = await persist();
    setBusy(null);
    if (!ok) return;
    toast.success(`تم حفظ "${name}". يمكنك إضافة مورد آخر.`);
    setForm(EMPTY);
    document.getElementById("supplierName")?.focus();
  }

  return (
    <>
      <PageHead eyebrow="الموردون" title="إضافة مورد" subtitle="سجّل بيانات المورد وحسابه البنكي لاستخدامها في طلبات الدفع.">
        <Button variant="outline" asChild>
          <Link to="/suppliers">
            <Truck /> دليل الموردين
          </Link>
        </Button>
      </PageHead>

      <form onSubmit={submit} noValidate autoComplete="off">
        <Panel title="بيانات المورد" icon={UserPlus} subtitle="الحقول المميزة بعلامة * مطلوبة">
          <div className="grid gap-4 md:grid-cols-2">
            <Field id="supplierName" label="اسم المورد" required error={errors["supplierName"]}>
              <Input id="supplierName" maxLength={100} value={form.supplierName} onChange={set("supplierName")} />
            </Field>
            <Field id="taxNumber" label="الرقم الضريبي" required error={errors["taxNumber"]}>
              <Input id="taxNumber" maxLength={20} className="ltr text-end" value={form.taxNumber} onChange={set("taxNumber")} />
            </Field>
            <Field id="bankName" label="اسم البنك" required error={errors["bankName"]}>
              <Input id="bankName" maxLength={80} value={form.bankName} onChange={set("bankName")} />
            </Field>
            <Field id="ibanNumber" label="رقم الآيبان" required error={errors["ibanNumber"]} hint="مثال: EG380019000500000000263180002">
              <Input
                id="ibanNumber"
                maxLength={42}
                className="ltr text-end font-mono"
                value={form.ibanNumber}
                onChange={set("ibanNumber")}
                onBlur={() => setForm((f) => ({ ...f, ibanNumber: normalizeIban(f.ibanNumber) }))}
              />
            </Field>
            <Field id="supplierEmail" label="البريد الإلكتروني" error={errors["supplierEmail"]}>
              <Input id="supplierEmail" type="email" maxLength={120} className="ltr text-end" value={form.supplierEmail} onChange={set("supplierEmail")} />
            </Field>
            <Field id="contactNumber" label="رقم الاتصال" error={errors["contactNumber"]}>
              <Input id="contactNumber" maxLength={20} className="ltr text-end" value={form.contactNumber} onChange={set("contactNumber")} />
            </Field>
            <Field id="supplierAddress" label="العنوان" className="md:col-span-2">
              <Input id="supplierAddress" maxLength={200} value={form.supplierAddress} onChange={set("supplierAddress")} />
            </Field>
          </div>
          <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t pt-4">
            <Button type="button" variant="ghost" asChild>
              <Link to="/suppliers">
                <X /> إلغاء
              </Link>
            </Button>
            <div className="flex flex-wrap gap-2">
              <Button type="button" variant="outline" disabled={busy !== null} onClick={() => void saveAnother()}>
                {busy === "another" ? <Spinner /> : null} حفظ وإضافة آخر
              </Button>
              <Button type="submit" disabled={busy !== null}>
                {busy === "save" ? <Spinner /> : <Save />} حفظ المورد
              </Button>
            </div>
          </div>
        </Panel>
      </form>
    </>
  );
}
