import { useMutation, useQuery, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { Bell, CalendarDays, Check, Eye, MessageSquare, Plus, Search, Send, X, Zap } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { toast } from "sonner";

import { ConfirmDialog, DetailItem, EmptyState, Field, PageHead, Pager, Panel, SectionTitle, StatusBadge } from "@/components/rawafed/ui";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";
import { useMe } from "@/hooks/use-me";
import { useReviewPayment } from "@/hooks/use-review-payment";
import { useSettings } from "@/hooks/use-settings";
import { supabase } from "@/integrations/supabase/client";
import { canReview } from "@/lib/access";
import { requirePage } from "@/lib/guard";
import { getInvoiceLink } from "@/lib/invoices.functions";
import { paymentDetailQuery, paymentsQuery, settingsQuery } from "@/lib/queries";
import { isPaymentType, PAYMENT_TYPE_LABELS, PAYMENT_TYPES, STATUS_LABELS, type PaymentStatus } from "@/lib/rawafed";
import { readPage, readStrings } from "@/lib/search";

interface RequestsSearch {
  q?: string;
  status?: string;
  type?: string;
  from?: string;
  to?: string;
  page?: number;
}
const FILTER_KEYS = ["q", "status", "type", "from", "to"] as const;
const ALL = "all";

export const Route = createFileRoute("/_authenticated/requests")({
  validateSearch: (s: Record<string, unknown>): RequestsSearch => {
    const out: RequestsSearch = readStrings(s, FILTER_KEYS);
    const page = readPage(s);
    return page ? { ...out, page } : out;
  },
  beforeLoad: ({ context }) => requirePage(context.me.role, "requests"),
  loaderDeps: ({ search }) => search,
  loader: async ({ context, deps }) => {
    const settings = await context.queryClient.ensureQueryData(settingsQuery);
    const { page, ...filters } = deps;
    await context.queryClient.ensureQueryData(paymentsQuery(filters, page ?? 1, settings.items_per_page));
  },
  head: () => ({ meta: [{ title: "طلبات الدفع · روافد | Rawafed" }] }),
  component: RequestsPage,
});

function RequestsPage() {
  const me = useMe();
  const { settings, money, date } = useSettings();
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const { page = 1, ...filters } = search;
  const { data } = useSuspenseQuery(paymentsQuery(filters, page, settings.items_per_page));
  const isSupplier = me.role === "user";
  const reviewer = canReview(me.role);

  const [form, setForm] = useState({ q: "", status: ALL, type: ALL, from: "", to: "" });
  useEffect(() => {
    setForm({ q: search.q ?? "", status: search.status ?? ALL, type: search.type ?? ALL, from: search.from ?? "", to: search.to ?? "" });
  }, [search.q, search.status, search.type, search.from, search.to]);
  const [detailId, setDetailId] = useState<string | null>(null);

  const status = search.status as PaymentStatus | undefined;
  const titles: Partial<Record<string, string>> = { pending: "الطلبات المعلقة", accepted: "الطلبات المعتمدة", cancel: "الطلبات المرفوضة" };
  const subs: Partial<Record<string, string>> = {
    pending: reviewer ? "طلبات بانتظار مراجعة واعتماد الدفعة." : "طلباتك التي تنتظر مراجعة معتمد الدفعات.",
    accepted: "طلبات تم اعتمادها وإتمامها.",
    cancel: isSupplier ? "طلباتك التي تم رفضها." : "طلبات تم رفضها أو إلغاؤها.",
  };
  const title = (status && titles[status]) ?? (isSupplier ? "طلباتي" : "طلبات الدفع");
  const subtitle =
    (status && subs[status]) ??
    (isSupplier ? "تابع طلباتك المعلقة والمرفوضة أو أرسل طلب تنبيه/استعجال." : "راجع الطلبات واتخذ الإجراء المناسب حسب دورك.");

  function apply(e: FormEvent) {
    e.preventDefault();
    const next: RequestsSearch = {};
    if (form.q.trim()) next.q = form.q.trim();
    if (form.status !== ALL) next.status = form.status;
    if (form.type !== ALL) next.type = form.type;
    if (form.from) next.from = form.from;
    if (form.to) next.to = form.to;
    void navigate({ to: ".", search: next });
  }

  const statusOptions: PaymentStatus[] = isSupplier ? ["pending", "cancel"] : ["pending", "accepted", "cancel"];

  return (
    <>
      <PageHead eyebrow="المدفوعات" title={title} subtitle={subtitle}>
        {me.role !== "approver" ? (
          <Button asChild>
            <Link to="/new-request">
              <Plus /> طلب دفعة جديد
            </Link>
          </Button>
        ) : null}
      </PageHead>

      <Panel className="mb-5">
        <form onSubmit={apply} className="grid gap-4 md:grid-cols-2 xl:grid-cols-5">
          <Field id="q" label="كلمة البحث">
            <Input id="q" value={form.q} onChange={(e) => setForm({ ...form, q: e.target.value })} placeholder="العنوان، المشروع، المورد…" />
          </Field>
          <Field id="status" label="الحالة">
            <Select value={form.status} onValueChange={(v) => setForm({ ...form, status: v })}>
              <SelectTrigger id="status">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={ALL}>كل الحالات</SelectItem>
                {statusOptions.map((s) => (
                  <SelectItem key={s} value={s}>
                    {STATUS_LABELS[s]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
          <Field id="type" label="نوع الدفعة">
            <Select value={form.type} onValueChange={(v) => setForm({ ...form, type: v })}>
              <SelectTrigger id="type">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={ALL}>كل الأنواع</SelectItem>
                {PAYMENT_TYPES.map((t) => (
                  <SelectItem key={t} value={t}>
                    {PAYMENT_TYPE_LABELS[t]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
          <Field id="from" label="من تاريخ">
            <Input id="from" type="date" value={form.from} onChange={(e) => setForm({ ...form, from: e.target.value })} />
          </Field>
          <Field id="to" label="إلى تاريخ">
            <Input id="to" type="date" value={form.to} onChange={(e) => setForm({ ...form, to: e.target.value })} />
          </Field>
          <div className="flex gap-2 md:col-span-2 xl:col-span-5">
            <Button type="submit">
              <Search /> بحث
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                void navigate({ to: ".", search: {} });
                toast.info("تم مسح جميع الفلاتر.");
              }}
            >
              مسح الفلاتر
            </Button>
          </div>
        </form>
      </Panel>

      <Panel title="النتائج" subtitle={`${data.total} طلب`} flush>
        {data.rows.length === 0 ? (
          <EmptyState text="لا توجد نتائج تطابق فلاتر البحث." icon={Search} />
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="text-start">الطلب</TableHead>
                <TableHead className="hidden text-start md:table-cell">المورد</TableHead>
                <TableHead className="text-start">الحالة</TableHead>
                <TableHead className="hidden text-start lg:table-cell">النوع</TableHead>
                <TableHead className="text-start">المبلغ</TableHead>
                <TableHead className="hidden text-start lg:table-cell">التاريخ</TableHead>
                <TableHead className="text-start">إجراءات</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.rows.map((r) => (
                <TableRow key={r.id} className="cursor-pointer" onClick={() => setDetailId(r.id)}>
                  <TableCell>
                    <span className="block font-semibold">{r.request_title}</span>
                    <span className="block text-xs text-muted-foreground">
                      {r.project_name}
                      {r.urgent ? " · استعجال مطلوب" : ""}
                      {r.reminder ? " · تنبيه مطلوب" : ""}
                    </span>
                  </TableCell>
                  <TableCell className="hidden md:table-cell">{r.supplier_name || "—"}</TableCell>
                  <TableCell>
                    <StatusBadge status={r.status} />
                    {r.postponed_until ? <small className="mt-1 block text-xs text-muted-foreground">مؤجل إلى {date(r.postponed_until)}</small> : null}
                  </TableCell>
                  <TableCell className="hidden lg:table-cell">{isPaymentType(r.payment_type) ? PAYMENT_TYPE_LABELS[r.payment_type] : "—"}</TableCell>
                  <TableCell className="font-semibold whitespace-nowrap tabular-nums">{money(r.amount)}</TableCell>
                  <TableCell className="hidden tabular-nums lg:table-cell">{date(r.created_at)}</TableCell>
                  <TableCell>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={(e) => {
                        e.stopPropagation();
                        setDetailId(r.id);
                      }}
                    >
                      <Eye /> <span className="hidden md:inline">تفاصيل</span>
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
        <Pager
          page={page}
          total={data.total}
          pageSize={settings.items_per_page}
          onPage={(p) => void navigate({ to: ".", search: (prev) => ({ ...prev, page: p }) })}
        />
      </Panel>

      {detailId ? <PaymentDialog id={detailId} onClose={() => setDetailId(null)} /> : null}
    </>
  );
}

function PaymentDialog({ id, onClose }: { id: string; onClose: () => void }) {
  const me = useMe();
  const { money, date, dateTime } = useSettings();
  const queryClient = useQueryClient();
  const { data, isPending } = useQuery(paymentDetailQuery(id));
  const fetchInvoice = useServerFn(getInvoiceLink);
  const hasInvoice = Boolean(data?.payment.invoice_image_path);
  const { data: invoice } = useQuery({
    queryKey: ["payments", "invoice", id],
    queryFn: () => fetchInvoice({ data: { paymentId: id } }),
    enabled: hasInvoice,
    staleTime: 4 * 60_000,
  });
  const review = useReviewPayment();
  const [confirm, setConfirm] = useState<"accepted" | "cancel" | null>(null);
  const [mode, setMode] = useState<"note" | "postpone" | null>(null);
  const [text, setText] = useState("");
  const [until, setUntil] = useState("");

  const refresh = () => {
    void queryClient.invalidateQueries({ queryKey: ["payments"] });
    void queryClient.invalidateQueries({ queryKey: ["activity"] });
  };

  const nudge = useMutation({
    mutationFn: async (type: "reminder" | "urgent") => {
      const { error } = await supabase.from("payment_nudges").insert({ payment_id: id, type, by_id: me.id });
      if (error) throw new Error(error.message);
      return type;
    },
    onSuccess: (type) => {
      toast.success(type === "urgent" ? "تم إرسال طلب الاستعجال إلى معتمدي الدفعات." : "تم إرسال طلب التنبيه إلى معتمدي الدفعات.");
      refresh();
    },
    onError: () => toast.error("تعذّر إرسال الطلب."),
  });

  const sendNote = useMutation({
    mutationFn: async () => {
      if (mode === "postpone") {
        const up = await supabase.from("payments").update({ postponed_until: until }).eq("id", id).eq("status", "pending").select("id");
        if (up.error || !up.data?.length) throw new Error(up.error?.message ?? "not updated");
        const note = `تم تأجيل الطلب إلى ${until}${text.trim() ? `: ${text.trim()}` : ""}`;
        const { error } = await supabase.from("payment_notes").insert({ payment_id: id, kind: "postpone", text: note, by_id: me.id });
        if (error) throw new Error(error.message);
      } else {
        const { error } = await supabase.from("payment_notes").insert({ payment_id: id, kind: "note", text: text.trim(), by_id: me.id });
        if (error) throw new Error(error.message);
      }
      return mode;
    },
    onSuccess: (m) => {
      toast.success(m === "postpone" ? "تم حفظ موعد التأجيل وإبلاغ المورد." : "تم إرسال الملاحظة للمورد.");
      setMode(null);
      setText("");
      refresh();
    },
    onError: () => toast.error("تعذّر الحفظ، حاول مرة أخرى."),
  });

  const p = data?.payment;
  const s = data?.supplier;
  const pending = p?.status === "pending";
  const reviewer = canReview(me.role);
  const word = confirm === "accepted" ? "اعتماد" : "رفض";
  const invoiceUrl = invoice?.path ? `${String(import.meta.env["VITE_SUPABASE_URL"] ?? "").replace(/\/+$/, "")}${invoice.path}` : null;

  return (
    <>
      <Dialog open onOpenChange={(open) => !open && onClose()}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
          <DialogHeader className="sm:text-start">
            <DialogTitle>{p?.request_title ?? "تفاصيل الطلب"}</DialogTitle>
            <DialogDescription>{p ? `رقم الطلب: ${p.request_no}` : isPending ? "جارٍ التحميل…" : "الطلب غير متاح."}</DialogDescription>
          </DialogHeader>
          {p ? (
            <div>
              <SectionTitle>بيانات الطلب</SectionTitle>
              <dl className="grid gap-2 sm:grid-cols-2">
                <DetailItem label="عنوان الطلب">{p.request_title}</DetailItem>
                <DetailItem label="الحالة">
                  <StatusBadge status={p.status} />
                </DetailItem>
                <DetailItem label="المشروع">{p.project_name}</DetailItem>
                <DetailItem label="نوع الدفعة">{isPaymentType(p.payment_type) ? PAYMENT_TYPE_LABELS[p.payment_type] : "—"}</DetailItem>
                <DetailItem label="المبلغ">{money(p.amount)}</DetailItem>
                <DetailItem label="تاريخ الإنشاء">{dateTime(p.created_at)}</DetailItem>
                {p.due_date ? <DetailItem label="تاريخ الاستحقاق">{date(p.due_date)}</DetailItem> : null}
                {p.request_ref ? <DetailItem label="مرجع الطلب" mono>{p.request_ref}</DetailItem> : null}
                {p.request_description ? <DetailItem label="وصف مختصر" full>{p.request_description}</DetailItem> : null}
                <DetailItem label="ملاحظات المورد" full>{p.notes || "لا توجد ملاحظات"}</DetailItem>
                <DetailItem label="مقدم الطلب">{p.owner_name || p.supplier_name || "—"}</DetailItem>
                <DetailItem label="طلبات التنبيه/الاستعجال" full>
                  {data.nudges.length === 0
                    ? "—"
                    : data.nudges.map((n) => (
                        <span key={n.id} className="block">
                          {n.type === "urgent" ? "طلب استعجال" : "طلب تنبيه"} · {dateTime(n.created_at)}
                        </span>
                      ))}
                </DetailItem>
              </dl>

              <SectionTitle>ملاحظات معتمد الدفعات</SectionTitle>
              <div className="grid gap-2 rounded-lg bg-muted px-3 py-2 text-sm">
                {data.notes.length === 0 ? (
                  <p className="text-muted-foreground">لا توجد ملاحظات من المعتمد بعد.</p>
                ) : (
                  data.notes.map((n) => (
                    <p key={n.id}>
                      <strong>{n.by_name || "معتمد الدفعات"}</strong> · {dateTime(n.created_at)}
                      <br />
                      {n.text}
                    </p>
                  ))
                )}
              </div>

              <SectionTitle>بيانات المورد</SectionTitle>
              <dl className="grid gap-2 sm:grid-cols-2">
                <DetailItem label="اسم المورد">{p.supplier_name || "—"}</DetailItem>
                <DetailItem label="البنك">{s?.bank_name || "—"}</DetailItem>
                <DetailItem label="الرقم الضريبي" mono>{s?.tax_number || "—"}</DetailItem>
                <DetailItem label="الآيبان" mono>{s?.iban_number || "—"}</DetailItem>
                <DetailItem label="البريد الإلكتروني" full mono>{s?.supplier_email || "—"}</DetailItem>
              </dl>

              {p.payment_type === "invoice" ? (
                <>
                  <SectionTitle>بيانات الفاتورة</SectionTitle>
                  <dl className="grid gap-2 sm:grid-cols-2">
                    <DetailItem label="رقم الفاتورة" mono>{p.invoice_number || "—"}</DetailItem>
                    <DetailItem label="الملف">{p.invoice_image_name || "—"}</DetailItem>
                    {invoiceUrl ? (
                      <DetailItem label="معاينة الفاتورة" full>
                        <img src={invoiceUrl} alt="صورة الفاتورة" loading="lazy" className="mt-1 max-h-96 rounded-md border" />
                      </DetailItem>
                    ) : null}
                  </dl>
                </>
              ) : null}
            </div>
          ) : null}
          <DialogFooter className="flex-wrap gap-2 sm:justify-start sm:space-x-0">
            {p && pending && reviewer ? (
              <>
                <Button className="bg-success text-primary-foreground hover:bg-success/90" onClick={() => setConfirm("accepted")}>
                  <Check /> اعتماد الطلب
                </Button>
                <Button variant="destructive" onClick={() => setConfirm("cancel")}>
                  <X /> رفض الطلب
                </Button>
                <Button
                  variant="outline"
                  onClick={() => {
                    setUntil(p.postponed_until ?? "");
                    setText("");
                    setMode("postpone");
                  }}
                >
                  <CalendarDays /> تأجيل
                </Button>
                <Button
                  variant="outline"
                  onClick={() => {
                    setText("");
                    setMode("note");
                  }}
                >
                  <MessageSquare /> إرسال ملاحظة
                </Button>
              </>
            ) : null}
            {p && pending && me.role === "user" ? (
              <>
                <Button className="bg-warning text-primary-foreground hover:bg-warning/90" disabled={nudge.isPending} onClick={() => nudge.mutate("urgent")}>
                  <Zap /> طلب استعجال
                </Button>
                <Button variant="outline" disabled={nudge.isPending} onClick={() => nudge.mutate("reminder")}>
                  <Bell /> طلب تنبيه
                </Button>
              </>
            ) : null}
            <Button variant="outline" onClick={onClose}>
              إغلاق
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={confirm !== null}
        onOpenChange={(open) => !open && setConfirm(null)}
        title={`${word} طلب الدفعة`}
        message={`هل تريد ${word} هذا الطلب؟`}
        confirmLabel={word}
        danger={confirm === "cancel"}
        onConfirm={() => confirm && review.mutate({ id, status: confirm }, { onSuccess: onClose })}
      />

      <Dialog open={mode !== null} onOpenChange={(open) => !open && setMode(null)}>
        <DialogContent>
          <DialogHeader className="sm:text-start">
            <DialogTitle>{mode === "postpone" ? "تأجيل طلب الدفعة" : "إرسال ملاحظة للمورد"}</DialogTitle>
            <DialogDescription>{p?.request_title}</DialogDescription>
          </DialogHeader>
          <div className="grid gap-4">
            {mode === "postpone" ? (
              <Field id="postponeDate" label="موعد المتابعة الجديد" required>
                <Input id="postponeDate" type="date" min={new Date().toISOString().slice(0, 10)} value={until} onChange={(e) => setUntil(e.target.value)} />
              </Field>
            ) : null}
            <Field id="noteText" label={mode === "postpone" ? "سبب التأجيل / ملاحظة للمورد (اختياري)" : "الملاحظة"}>
              <Textarea id="noteText" rows={4} maxLength={500} value={text} onChange={(e) => setText(e.target.value)} placeholder={mode === "postpone" ? "اختياري" : "اكتب ملاحظتك للمورد"} />
            </Field>
          </div>
          <DialogFooter className="gap-2 sm:justify-start sm:space-x-0">
            <Button
              disabled={sendNote.isPending}
              onClick={() => {
                if (mode === "postpone" && !until) return void toast.error("حدد تاريخ المتابعة.");
                if (mode === "note" && !text.trim()) return void toast.error("اكتب الملاحظة قبل الإرسال.");
                sendNote.mutate();
              }}
            >
              <Send /> {mode === "postpone" ? "حفظ التأجيل" : "إرسال الملاحظة"}
            </Button>
            <Button variant="outline" onClick={() => setMode(null)}>
              إلغاء
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
