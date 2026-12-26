import { useMutation, useQuery, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Copy, Eye, Plus, Search, StickyNote, Truck, UserPlus } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { toast } from "sonner";

import { DetailItem, EmptyState, Field, PageHead, Pager, Panel, SectionTitle } from "@/components/rawafed/ui";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";
import { useMe } from "@/hooks/use-me";
import { useSettings } from "@/hooks/use-settings";
import { supabase } from "@/integrations/supabase/client";
import { requirePage } from "@/lib/guard";
import { settingsQuery, statsQuery, suppliersQuery, type Supplier } from "@/lib/queries";
import { readPage, readStrings } from "@/lib/search";

interface SuppliersSearch {
  q?: string;
  bank?: string;
  from?: string;
  to?: string;
  page?: number;
}
const FILTER_KEYS = ["q", "bank", "from", "to"] as const;

export const Route = createFileRoute("/_authenticated/suppliers")({
  validateSearch: (s: Record<string, unknown>): SuppliersSearch => {
    const out: SuppliersSearch = readStrings(s, FILTER_KEYS);
    const page = readPage(s);
    return page ? { ...out, page } : out;
  },
  beforeLoad: ({ context }) => requirePage(context.me.role, "suppliers"),
  loaderDeps: ({ search }) => search,
  loader: async ({ context, deps }) => {
    const settings = await context.queryClient.ensureQueryData(settingsQuery);
    const { page, ...filters } = deps;
    await context.queryClient.ensureQueryData(suppliersQuery(filters, page ?? 1, settings.items_per_page));
  },
  head: () => ({ meta: [{ title: "دليل الموردين · روافد | Rawafed" }] }),
  component: SuppliersPage,
});

function SuppliersPage() {
  const { settings } = useSettings();
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const { page = 1, ...filters } = search;
  const { data } = useSuspenseQuery(suppliersQuery(filters, page, settings.items_per_page));
  const [form, setForm] = useState({ q: "", bank: "", from: "", to: "" });
  useEffect(() => {
    setForm({ q: search.q ?? "", bank: search.bank ?? "", from: search.from ?? "", to: search.to ?? "" });
  }, [search.q, search.bank, search.from, search.to]);
  const [detail, setDetail] = useState<Supplier | null>(null);

  function apply(e: FormEvent) {
    e.preventDefault();
    const next: SuppliersSearch = {};
    if (form.q.trim()) next.q = form.q.trim();
    if (form.bank.trim()) next.bank = form.bank.trim();
    if (form.from) next.from = form.from;
    if (form.to) next.to = form.to;
    void navigate({ to: ".", search: next });
  }

  return (
    <>
      <PageHead eyebrow="الموردون" title="دليل الموردين" subtitle="ابحث عن مورد بالاسم أو البنك أو الرقم الضريبي.">
        <Button asChild>
          <Link to="/new-supplier">
            <UserPlus /> إضافة مورد
          </Link>
        </Button>
      </PageHead>

      <Panel className="mb-5">
        <form onSubmit={apply} className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          <Field id="q" label="كلمة البحث">
            <Input id="q" value={form.q} onChange={(e) => setForm({ ...form, q: e.target.value })} placeholder="الاسم، البريد، الرقم الضريبي، الهاتف" />
          </Field>
          <Field id="bank" label="البنك">
            <Input id="bank" value={form.bank} onChange={(e) => setForm({ ...form, bank: e.target.value })} placeholder="اسم البنك" />
          </Field>
          <Field id="from" label="أضيف من تاريخ">
            <Input id="from" type="date" value={form.from} onChange={(e) => setForm({ ...form, from: e.target.value })} />
          </Field>
          <Field id="to" label="إلى تاريخ">
            <Input id="to" type="date" value={form.to} onChange={(e) => setForm({ ...form, to: e.target.value })} />
          </Field>
          <div className="flex gap-2 md:col-span-2 xl:col-span-4">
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

      <Panel title="الموردون" subtitle={`${data.total} مورد`} flush>
        {data.rows.length === 0 ? (
          <EmptyState text="لا يوجد موردون مطابقون. جرّب كلمة بحث أخرى أو أضف موردًا جديدًا." icon={Truck} />
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="text-start">المورد</TableHead>
                <TableHead className="text-start">البنك</TableHead>
                <TableHead className="hidden text-start lg:table-cell">الرقم الضريبي</TableHead>
                <TableHead className="hidden text-start xl:table-cell">الآيبان</TableHead>
                <TableHead className="hidden text-start lg:table-cell">البريد</TableHead>
                <TableHead className="text-start">إجراءات</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.rows.map((s) => (
                <TableRow key={s.id} className="cursor-pointer" onClick={() => setDetail(s)}>
                  <TableCell>
                    <span className="block font-semibold">{s.supplier_name}</span>
                    <span className="ltr block text-end text-xs text-muted-foreground">{s.contact_number || s.supplier_email}</span>
                  </TableCell>
                  <TableCell>{s.bank_name || "—"}</TableCell>
                  <TableCell className="ltr hidden text-end font-mono text-xs lg:table-cell">{s.tax_number}</TableCell>
                  <TableCell className="ltr hidden text-end font-mono text-xs xl:table-cell">{s.iban_number}</TableCell>
                  <TableCell className="ltr hidden text-end lg:table-cell">{s.supplier_email || "—"}</TableCell>
                  <TableCell onClick={(e) => e.stopPropagation()}>
                    <span className="flex gap-1.5">
                      <Button variant="outline" size="sm" onClick={() => setDetail(s)}>
                        <Eye /> <span className="hidden md:inline">تفاصيل</span>
                      </Button>
                      <Button size="sm" asChild>
                        <Link to="/new-request" search={{ supplier: s.id }} title="طلب دفعة">
                          <Plus /> <span className="hidden md:inline">دفعة</span>
                        </Link>
                      </Button>
                    </span>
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

      {detail ? <SupplierDialog supplier={detail} onClose={() => setDetail(null)} /> : null}
    </>
  );
}

function SupplierDialog({ supplier: s, onClose }: { supplier: Supplier; onClose: () => void }) {
  const me = useMe();
  const { money, date } = useSettings();
  const queryClient = useQueryClient();
  const { data: totals } = useQuery(statsQuery(s.id));
  const [note, setNote] = useState("");

  const addNote = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from("supplier_notes").insert({ supplier_id: s.id, note: note.trim(), created_by: me.id });
      if (error) throw new Error(error.message);
    },
    onSuccess: () => {
      toast.success("تم حفظ الملاحظة على المورد.");
      setNote("");
      void queryClient.invalidateQueries({ queryKey: ["supplierNotes"] });
    },
    onError: () => toast.error("تعذّر حفظ الملاحظة."),
  });

  async function copyIban() {
    try {
      await navigator.clipboard.writeText(s.iban_number);
      toast.success("تم نسخ الآيبان.");
    } catch {
      toast.error("تعذّر النسخ من المتصفح.");
    }
  }

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader className="sm:text-start">
          <DialogTitle>{s.supplier_name}</DialogTitle>
          <DialogDescription>بيانات المورد والمبالغ المرتبطة به</DialogDescription>
        </DialogHeader>
        <div>
          <SectionTitle>بيانات المورد</SectionTitle>
          <dl className="grid gap-2 sm:grid-cols-2">
            <DetailItem label="اسم المورد">{s.supplier_name}</DetailItem>
            <DetailItem label="الرقم الضريبي" mono>{s.tax_number || "—"}</DetailItem>
            <DetailItem label="البنك">{s.bank_name || "—"}</DetailItem>
            <DetailItem label="رقم الآيبان" mono>{s.iban_number || "—"}</DetailItem>
            <DetailItem label="البريد الإلكتروني" mono>{s.supplier_email || "—"}</DetailItem>
            <DetailItem label="رقم الاتصال" mono>{s.contact_number || "—"}</DetailItem>
            <DetailItem label="العنوان">{s.supplier_address || "—"}</DetailItem>
            <DetailItem label="تاريخ الإضافة">{date(s.created_at)}</DetailItem>
          </dl>
          <SectionTitle>ملخص التعاملات</SectionTitle>
          <dl className="grid gap-2 sm:grid-cols-2">
            <DetailItem label="عدد الطلبات">{totals ? totals.total : "…"}</DetailItem>
            <DetailItem label="إجمالي المبالغ">{totals ? money(totals.totalAmount) : "…"}</DetailItem>
          </dl>
          <SectionTitle>إضافة ملاحظة على المورد</SectionTitle>
          <div className="grid gap-2">
            <Textarea aria-label="ملاحظة على المورد" rows={2} maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} placeholder="مثال: تم التحقق من بيانات الحساب البنكي." />
            <div>
              <Button variant="outline" size="sm" disabled={!note.trim() || addNote.isPending} onClick={() => addNote.mutate()}>
                <StickyNote /> حفظ الملاحظة
              </Button>
            </div>
          </div>
        </div>
        <DialogFooter className="flex-wrap gap-2 sm:justify-start sm:space-x-0">
          <Button asChild>
            <Link to="/new-request" search={{ supplier: s.id }}>
              <Plus /> إنشاء طلب دفعة
            </Link>
          </Button>
          <Button variant="outline" onClick={() => void copyIban()}>
            <Copy /> نسخ الآيبان
          </Button>
          <Button variant="outline" onClick={onClose}>
            إغلاق
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
