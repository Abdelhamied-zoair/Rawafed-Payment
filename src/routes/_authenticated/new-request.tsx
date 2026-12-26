import { useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { CloudUpload, FileText, Minus, Plus, Send, UserPlus, Users, X } from "lucide-react";
import { useEffect, useState, type ChangeEvent, type FormEvent } from "react";
import { toast } from "sonner";

import { SupplierPicker } from "@/components/rawafed/supplier-picker";
import { DetailItem, Field, PageHead, Panel, Pill, SectionTitle, Spinner } from "@/components/rawafed/ui";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useMe } from "@/hooks/use-me";
import { useSettings } from "@/hooks/use-settings";
import { supabase } from "@/integrations/supabase/client";
import { isManager } from "@/lib/access";
import { requirePage } from "@/lib/guard";
import { uploadInvoice } from "@/lib/invoices.functions";
import { supplierQuery, type Supplier } from "@/lib/queries";
import {
  CURRENCIES,
  hasErrors,
  INVOICE_MIME_TYPES,
  MAX_INVOICE_BYTES,
  PAYMENT_TYPE_LABELS,
  PAYMENT_TYPES,
  validatePayment,
  type Errors,
} from "@/lib/rawafed";
import { readStrings } from "@/lib/search";

export const Route = createFileRoute("/_authenticated/new-request")({
  validateSearch: (s: Record<string, unknown>): { supplier?: string } => readStrings(s, ["supplier"] as const),
  beforeLoad: ({ context }) => requirePage(context.me.role, "newRequest"),
  head: () => ({ meta: [{ title: "طلب دفعة جديد · روافد | Rawafed" }] }),
  component: NewRequestPage,
});

function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(",")[1] ?? "");
    reader.onerror = () => reject(new Error("read failed"));
    reader.readAsDataURL(file);
  });
}

function NewRequestPage() {
  const me = useMe();
  const { settings, money } = useSettings();
  const search = Route.useSearch();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const upload = useServerFn(uploadInvoice);
  const isSupplier = me.role === "user";
  const manager = isManager(me.role);

  // A supplier account is locked to its own supplier; managers may arrive with one preselected.
  const presetId = isSupplier ? me.supplierId : (search.supplier ?? null);
  const { data: preset, isFetched: presetFetched } = useQuery({ ...supplierQuery(presetId ?? ""), enabled: Boolean(presetId) });

  const [supplier, setSupplier] = useState<Supplier | null>(null);
  useEffect(() => {
    if (preset) setSupplier(preset);
  }, [preset]);

  const [form, setForm] = useState({
    paymentType: "",
    projectName: "",
    amount: "",
    notes: "",
    invoiceNumber: "",
    requestTitle: "",
    requestRef: "",
    dueDate: "",
    requestDescription: "",
  });
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [details, setDetails] = useState(false);
  const [errors, setErrors] = useState<Errors>({});
  const [busy, setBusy] = useState(false);

  useEffect(() => () => {
    if (preview) URL.revokeObjectURL(preview);
  }, [preview]);

  const set = (key: keyof typeof form) => (e: ChangeEvent<HTMLInputElement>) => {
    setForm((f) => ({ ...f, [key]: e.target.value }));
    setErrors((prev) => {
      const { [key]: _removed, ...rest } = prev;
      return rest;
    });
  };

  function pickFile(e: ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0] ?? null;
    setFile(null);
    setPreview(null);
    if (!f) return;
    if (f.size > MAX_INVOICE_BYTES) {
      e.target.value = "";
      toast.error("صورة الفاتورة يجب ألا تتجاوز 2 ميجابايت.");
      return;
    }
    if (!INVOICE_MIME_TYPES.includes(f.type)) {
      e.target.value = "";
      toast.error("اختر صورة بصيغة PNG أو JPG أو WEBP أو GIF.");
      return;
    }
    setFile(f);
    setPreview(URL.createObjectURL(f));
    setErrors((prev) => {
      const { invoiceImage: _removed, ...rest } = prev;
      return rest;
    });
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    const invoice = form.paymentType === "invoice";
    const next = validatePayment(
      { ...form, supplierId: supplier?.id ?? "" },
      { fileProvided: Boolean(file), detailsVisible: details },
    );
    setErrors(next);
    if (hasErrors(next) || !supplier) {
      toast.error("يرجى إكمال الحقول المطلوبة قبل الإرسال.");
      return;
    }
    setBusy(true);
    const { data, error } = await supabase
      .from("payments")
      .insert({
        owner_id: me.id,
        supplier_id: supplier.id,
        payment_type: form.paymentType,
        project_name: form.projectName.trim(),
        amount: Number(form.amount),
        notes: form.notes.trim(),
        invoice_number: invoice ? form.invoiceNumber.trim() : "",
        request_title: form.requestTitle.trim(),
        request_ref: form.requestRef.trim(),
        due_date: form.dueDate || null,
        request_description: form.requestDescription.trim(),
      })
      .select("id")
      .single();
    if (error || !data) {
      setBusy(false);
      toast.error("تعذّر إرسال الطلب، حاول مرة أخرى.");
      return;
    }
    let uploaded = true;
    if (invoice && file) {
      try {
        const base64 = await fileToBase64(file);
        const result = await upload({ data: { paymentId: data.id, fileName: file.name, contentType: file.type, base64 } });
        uploaded = result.ok;
      } catch {
        uploaded = false;
      }
    }
    void queryClient.invalidateQueries({ queryKey: ["payments"] });
    if (uploaded) toast.success("تم إرسال الطلب بنجاح وهو الآن بانتظار الاعتماد.");
    else toast.warning("تم إرسال الطلب، لكن تعذّر رفع صورة الفاتورة.");
    await navigate({ to: "/requests", search: { status: "pending" } });
  }

  const symbol = CURRENCIES[settings.currency]?.symbol ?? "ر.س";
  const unlinked = isSupplier && (!me.supplierId || (presetFetched && !preset));

  return (
    <>
      <PageHead eyebrow="المدفوعات" title="طلب دفعة جديد" subtitle="يُحفظ الطلب بحالة معلق حتى يعتمده مدير أو معتمد الدفعات.">
        {manager ? (
          <Button variant="outline" asChild>
            <Link to="/suppliers">
              <Users /> دليل الموردين
            </Link>
          </Button>
        ) : null}
      </PageHead>

      <form onSubmit={submit} noValidate autoComplete="off">
        <Panel title="بيانات طلب الدفعة" icon={FileText} subtitle="البيانات البنكية تُسحب تلقائيًا من ملف المورد المختار">
          <SectionTitle>1. المورد</SectionTitle>
          {unlinked ? (
            <p role="alert" className="rounded-lg bg-warning-soft p-3 text-sm text-warning">
              لا يوجد مورد مرتبط بحسابك. تواصل مع المدير لربط الحساب بسجل المورد.
            </p>
          ) : (
            <Field
              id="supplier"
              label="اختر المورد"
              required
              error={errors["supplierId"]}
              hint={supplier ? "تم اختيار المورد. ستُحفظ بياناته مع الطلب." : "اضغط على الحقل ثم اكتب للبحث واختر المورد من القائمة."}
            >
              <div className="flex flex-wrap gap-2">
                <div className="min-w-0 flex-1 basis-64">
                  <SupplierPicker id="supplier" selected={supplier} onSelect={setSupplier} disabled={isSupplier} invalid={Boolean(errors["supplierId"])} />
                </div>
                {manager ? (
                  <Button type="button" variant="outline" asChild>
                    <Link to="/new-supplier">
                      <UserPlus /> مورد جديد
                    </Link>
                  </Button>
                ) : null}
              </div>
            </Field>
          )}
          {supplier ? (
            <dl className="mt-3 grid gap-2 sm:grid-cols-2">
              <DetailItem label="البريد الإلكتروني" mono>{supplier.supplier_email || "—"}</DetailItem>
              <DetailItem label="الرقم الضريبي" mono>{supplier.tax_number || "—"}</DetailItem>
              <DetailItem label="البنك">{supplier.bank_name || "—"}</DetailItem>
              <DetailItem label="رقم الآيبان" mono>{supplier.iban_number || "—"}</DetailItem>
            </dl>
          ) : null}

          <SectionTitle>2. تفاصيل الدفعة</SectionTitle>
          <div className="grid gap-4 md:grid-cols-2">
            <Field id="paymentType" label="نوع الدفعة" required error={errors["paymentType"]}>
              <Select
                value={form.paymentType}
                onValueChange={(v) => {
                  setForm((f) => ({ ...f, paymentType: v, ...(v === "invoice" ? {} : { invoiceNumber: "" }) }));
                  if (v !== "invoice") {
                    setFile(null);
                    setPreview(null);
                  }
                  setErrors((prev) => {
                    const { paymentType: _removed, ...rest } = prev;
                    return rest;
                  });
                }}
              >
                <SelectTrigger id="paymentType" aria-invalid={errors["paymentType"] ? true : undefined}>
                  <SelectValue placeholder="اختر نوع الدفعة" />
                </SelectTrigger>
                <SelectContent>
                  {PAYMENT_TYPES.map((t) => (
                    <SelectItem key={t} value={t}>
                      {PAYMENT_TYPE_LABELS[t]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
            <Field id="projectName" label="اسم المشروع" required error={errors["projectName"]}>
              <Input id="projectName" maxLength={80} placeholder="مثال: مشروع الواحة" value={form.projectName} onChange={set("projectName")} />
            </Field>
            <Field id="amount" label={`مبلغ الدفعة (${symbol})`} required error={errors["amount"]}>
              <Input id="amount" type="number" min="0.01" step="0.01" inputMode="decimal" placeholder="0.00" className="ltr text-end" value={form.amount} onChange={set("amount")} />
            </Field>
            <Field id="notes" label="ملاحظات (اختياري)">
              <Input id="notes" maxLength={200} placeholder="أي ملاحظات إضافية" value={form.notes} onChange={set("notes")} />
            </Field>
          </div>

          {form.paymentType === "invoice" ? (
            <>
              <SectionTitle>بيانات الفاتورة</SectionTitle>
              <div className="grid gap-4 md:grid-cols-2">
                <Field id="invoiceNumber" label="رقم الفاتورة" required error={errors["invoiceNumber"]}>
                  <Input id="invoiceNumber" maxLength={40} placeholder="INV-2026-0001" className="ltr text-end" value={form.invoiceNumber} onChange={set("invoiceNumber")} />
                </Field>
                <Field id="invoiceImage" label="صورة الفاتورة" required error={errors["invoiceImage"]}>
                  <label htmlFor="invoiceImage" className="flex cursor-pointer items-center gap-3 rounded-lg border border-dashed border-input p-3 hover:bg-accent">
                    {preview ? (
                      <img src={preview} alt="" className="size-12 rounded-md object-cover" />
                    ) : (
                      <span className="inline-flex size-12 items-center justify-center rounded-md bg-primary-soft text-primary">
                        <CloudUpload className="size-5" aria-hidden="true" />
                      </span>
                    )}
                    <span className="grid min-w-0 text-sm font-semibold">
                      اختر صورة الفاتورة
                      <small className="truncate font-normal text-muted-foreground">
                        {file ? `${file.name} · ${Math.ceil(file.size / 1024)} KB` : "PNG أو JPG، بحد أقصى 2 ميجابايت"}
                      </small>
                    </span>
                    <input id="invoiceImage" type="file" accept={INVOICE_MIME_TYPES.join(",")} className="sr-only" onChange={pickFile} />
                  </label>
                </Field>
              </div>
            </>
          ) : null}

          <div className="mt-5">
            <Button type="button" variant="ghost" aria-expanded={details} onClick={() => setDetails((v) => !v)}>
              {details ? <Minus /> : <Plus />} {details ? "إخفاء تفاصيل الطلب الإضافية" : "تفاصيل الطلب الإضافية (اختياري)"}
            </Button>
            {details ? (
              <div className="mt-3 grid gap-4 md:grid-cols-2">
                <Field id="requestTitle" label="عنوان الطلب" error={errors["requestTitle"]}>
                  <Input id="requestTitle" maxLength={90} placeholder="مثال: دفعة توريد معدات" value={form.requestTitle} onChange={set("requestTitle")} />
                </Field>
                <Field id="requestRef" label="مرجع الطلب">
                  <Input id="requestRef" maxLength={40} placeholder="مرجع داخلي (اختياري)" className="ltr text-end" value={form.requestRef} onChange={set("requestRef")} />
                </Field>
                <Field id="dueDate" label="تاريخ الاستحقاق">
                  <Input id="dueDate" type="date" value={form.dueDate} onChange={set("dueDate")} />
                </Field>
                <Field id="requestDescription" label="وصف مختصر">
                  <Input id="requestDescription" maxLength={200} placeholder="وصف مختصر للطلب" value={form.requestDescription} onChange={set("requestDescription")} />
                </Field>
              </div>
            ) : null}
          </div>

          <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t pt-4">
            <Button type="button" variant="ghost" asChild>
              <Link to={manager ? "/home" : "/requests"}>
                <X /> إلغاء
              </Link>
            </Button>
            <div className="flex items-center gap-3">
              {supplier ? (
                <Pill tone="primary">
                  {supplier.supplier_name}
                  {Number(form.amount) > 0 ? ` · ${money(form.amount)}` : ""}
                </Pill>
              ) : null}
              <Button type="submit" disabled={busy || unlinked}>
                {busy ? <Spinner /> : <Send />} {busy ? "جارٍ إرسال الطلب…" : "إرسال الطلب"}
              </Button>
            </div>
          </div>
        </Panel>
      </form>
    </>
  );
}
