import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link, type LinkProps } from "@tanstack/react-router";
import type { LucideIcon } from "lucide-react";
import {
  ArrowLeft,
  ChartColumn,
  ChartPie,
  Check,
  CheckCircle2,
  Clock,
  FilePlus2,
  History,
  Info,
  Plus,
  Receipt,
  SearchCheck,
  Truck,
  UserPlus,
  Users,
  X,
  XCircle,
} from "lucide-react";
import { useState } from "react";

import { ConfirmDialog, EmptyState, PageHead, Panel, StatusBadge, toneClass, UserAvatar, type Tone } from "@/components/rawafed/ui";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useMe } from "@/hooks/use-me";
import { useReviewPayment } from "@/hooks/use-review-payment";
import { useSettings } from "@/hooks/use-settings";
import { requirePage } from "@/lib/guard";
import { paymentsQuery, recentSuppliersQuery, statsQuery, type Payment } from "@/lib/queries";

const recentPayments = paymentsQuery({}, 1, 5);

export const Route = createFileRoute("/_authenticated/home")({
  beforeLoad: ({ context }) => requirePage(context.me.role, "home"),
  loader: ({ context }) =>
    Promise.all([
      context.queryClient.ensureQueryData(statsQuery()),
      context.queryClient.ensureQueryData(recentPayments),
      context.queryClient.ensureQueryData(recentSuppliersQuery),
    ]),
  head: () => ({ meta: [{ title: "لوحة التحكم · روافد | Rawafed" }] }),
  component: HomePage,
});

function StatCard(props: { label: string; value: number; note: string; icon: LucideIcon; tone: Tone; link: LinkProps }) {
  return (
    <Link {...props.link} className="rounded-xl border bg-card p-4 shadow-panel transition-transform hover:-translate-y-0.5">
      <span className={`mb-3 inline-flex size-10 items-center justify-center rounded-lg ${toneClass(props.tone)}`}>
        <props.icon className="size-5" aria-hidden="true" />
      </span>
      <p className="text-xs font-semibold text-muted-foreground">{props.label}</p>
      <p className="text-2xl font-extrabold tabular-nums">{props.value}</p>
      <p className="mt-1 truncate text-xs text-muted-foreground">{props.note}</p>
    </Link>
  );
}

function QuickCard(props: { title: string; text: string; icon: LucideIcon; tone: Tone; link: LinkProps }) {
  return (
    <Link {...props.link} className="group relative grid gap-1 rounded-xl border bg-card p-4 shadow-panel transition-colors hover:border-primary">
      <span className={`mb-2 inline-flex size-10 items-center justify-center rounded-lg ${toneClass(props.tone)}`}>
        <props.icon className="size-5" aria-hidden="true" />
      </span>
      <span className="font-bold">{props.title}</span>
      <span className="text-xs text-muted-foreground">{props.text}</span>
      <ArrowLeft className="absolute end-4 top-4 size-4 text-muted-foreground transition-transform group-hover:-translate-x-1" aria-hidden="true" />
    </Link>
  );
}

function HomePage() {
  const me = useMe();
  const { money, date } = useSettings();
  const { data: stats } = useSuspenseQuery(statsQuery());
  const { data: payments } = useSuspenseQuery(recentPayments);
  const { data: suppliers } = useSuspenseQuery(recentSuppliersQuery);
  const review = useReviewPayment();
  const [confirm, setConfirm] = useState<{ row: Payment; status: "accepted" | "cancel" } | null>(null);

  const today = new Date().toLocaleDateString("ar-EG", { weekday: "long", year: "numeric", month: "long", day: "numeric" });
  const word = confirm?.status === "accepted" ? "اعتماد" : "رفض";

  return (
    <>
      <PageHead eyebrow="لوحة التحكم" title={`مرحبًا، ${me.name}`} subtitle={today}>
        <Button variant="outline" asChild>
          <Link to="/new-supplier">
            <UserPlus /> إضافة مورد
          </Link>
        </Button>
        <Button asChild>
          <Link to="/new-request">
            <Plus /> طلب دفعة جديد
          </Link>
        </Button>
      </PageHead>

      {stats.total === 0 || suppliers.total === 0 ? (
        <div className="mb-5 flex items-start gap-3 rounded-xl bg-info-soft p-4 text-sm text-info">
          <Info className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          <p>
            <strong>ابدأ من هنا:</strong> أضف الموردين أولًا ثم أنشئ طلبات الدفع، لتُملأ بيانات الحساب البنكي تلقائيًا داخل كل طلب.
          </p>
        </div>
      ) : null}

      <section aria-label="ملخص سريع" className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-5">
        <StatCard label="إجمالي الطلبات" value={stats.total} note="منذ بداية الاستخدام" icon={Receipt} tone="primary" link={{ to: "/requests" }} />
        <StatCard label="طلبات معلقة" value={stats.pending} note={`${money(stats.pendingAmount)} بانتظار الاعتماد`} icon={Clock} tone="warn" link={{ to: "/requests", search: { status: "pending" } }} />
        <StatCard label="طلبات مكتملة" value={stats.accepted} note={`${money(stats.acceptedAmount)} تم اعتمادها`} icon={CheckCircle2} tone="ok" link={{ to: "/requests", search: { status: "accepted" } }} />
        <StatCard label="طلبات مرفوضة" value={stats.cancel} note="طلبات لم تكتمل" icon={XCircle} tone="err" link={{ to: "/requests", search: { status: "cancel" } }} />
        <StatCard label="الموردون" value={suppliers.total} note={suppliers.total ? "موردون في الدليل" : "لا يوجد موردون بعد"} icon={Truck} tone="teal" link={{ to: "/suppliers" }} />
      </section>

      <h2 className="mt-7 mb-3.5 text-lg font-extrabold">الإجراءات السريعة</h2>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
        <QuickCard title="طلب دفعة جديد" text="أنشئ طلبًا مع المورد والمبلغ ورفع الفاتورة" icon={FilePlus2} tone="primary" link={{ to: "/new-request" }} />
        <QuickCard title="إضافة مورد" text="سجّل موردًا جديدًا مع الآيبان وبيانات الاتصال" icon={UserPlus} tone="ok" link={{ to: "/new-supplier" }} />
        <QuickCard title="البحث عن طلب" text="فلتر الطلبات بالحالة والنوع والتاريخ" icon={SearchCheck} tone="warn" link={{ to: "/requests" }} />
        <QuickCard title="البحث عن مورد" text="ابحث بالاسم أو البنك أو الرقم الضريبي" icon={Users} tone="teal" link={{ to: "/suppliers" }} />
        <QuickCard title="التقارير" text="إحصائيات المدفوعات والإشعارات وملاحظات الموردين" icon={ChartPie} tone="purple" link={{ to: "/reports" }} />
      </div>

      <div className="mt-7 grid gap-5 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <Panel
          title="أحدث الطلبات"
          icon={History}
          subtitle="آخر خمسة طلبات أضيفت إلى النظام"
          flush
          action={
            <Button variant="outline" size="sm" asChild>
              <Link to="/requests">عرض الكل</Link>
            </Button>
          }
        >
          {payments.rows.length === 0 ? (
            <EmptyState text="لا توجد طلبات بعد. ابدأ بإنشاء أول طلب دفعة." icon={FilePlus2} />
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="text-start">الطلب</TableHead>
                  <TableHead className="hidden text-start md:table-cell">المورد</TableHead>
                  <TableHead className="text-start">المبلغ</TableHead>
                  <TableHead className="text-start">الحالة</TableHead>
                  <TableHead className="hidden text-start md:table-cell">التاريخ</TableHead>
                  <TableHead className="text-start">إجراءات</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {payments.rows.map((r) => (
                  <TableRow key={r.id}>
                    <TableCell>
                      <span className="block font-semibold">{r.request_title}</span>
                      <span className="block text-xs text-muted-foreground">{r.project_name}</span>
                    </TableCell>
                    <TableCell className="hidden md:table-cell">{r.supplier_name || "—"}</TableCell>
                    <TableCell className="font-semibold whitespace-nowrap tabular-nums">{money(r.amount)}</TableCell>
                    <TableCell>
                      <StatusBadge status={r.status} />
                    </TableCell>
                    <TableCell className="hidden tabular-nums md:table-cell">{date(r.created_at)}</TableCell>
                    <TableCell>
                      {r.status === "pending" ? (
                        <span className="flex gap-1.5">
                          <Button size="sm" className="bg-success text-primary-foreground hover:bg-success/90" title="اعتماد الدفعة" onClick={() => setConfirm({ row: r, status: "accepted" })}>
                            <Check /> <span className="hidden md:inline">اعتماد</span>
                          </Button>
                          <Button size="sm" variant="destructive" title="رفض الطلب" onClick={() => setConfirm({ row: r, status: "cancel" })}>
                            <X /> <span className="hidden md:inline">رفض</span>
                          </Button>
                        </span>
                      ) : null}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </Panel>

        <div className="grid content-start gap-5">
          <Panel title="ملخص المبالغ" icon={ChartColumn}>
            <p className="text-xs text-muted-foreground">إجمالي المبالغ المطلوبة</p>
            <p className="text-2xl font-extrabold tabular-nums">{money(stats.totalAmount)}</p>
            <div className="mt-4 grid gap-2 text-sm">
              <div className="flex justify-between">
                <span className="flex items-center gap-2">
                  <span className="size-2 rounded-full bg-warning" /> معلقة
                </span>
                <span className="font-semibold tabular-nums">{money(stats.pendingAmount)}</span>
              </div>
              <div className="flex justify-between">
                <span className="flex items-center gap-2">
                  <span className="size-2 rounded-full bg-success" /> معتمدة
                </span>
                <span className="font-semibold tabular-nums">{money(stats.acceptedAmount)}</span>
              </div>
            </div>
          </Panel>

          <Panel
            title="أحدث الموردين"
            icon={Truck}
            action={
              <Link to="/suppliers" className="text-sm font-semibold text-primary hover:underline">
                الدليل
              </Link>
            }
          >
            {suppliers.rows.length === 0 ? (
              <EmptyState text="لا يوجد موردون مسجلون بعد." icon={UserPlus} />
            ) : (
              <div className="grid gap-3">
                {suppliers.rows.map((s) => (
                  <div key={s.id} className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3">
                    <UserAvatar name={s.supplier_name} />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-bold">{s.supplier_name}</p>
                      <p className="truncate text-xs text-muted-foreground">{s.bank_name || "—"}</p>
                    </div>
                    <Button variant="outline" size="sm" asChild>
                      <Link to="/new-request" search={{ supplier: s.id }} title="طلب دفعة لهذا المورد">
                        دفعة
                      </Link>
                    </Button>
                  </div>
                ))}
              </div>
            )}
          </Panel>
        </div>
      </div>

      <ConfirmDialog
        open={confirm !== null}
        onOpenChange={(open) => !open && setConfirm(null)}
        title={`${word} طلب الدفعة`}
        message={confirm ? `هل تريد ${word} طلب "${confirm.row.request_title}" بمبلغ ${money(confirm.row.amount)}؟` : ""}
        confirmLabel={word}
        danger={confirm?.status === "cancel"}
        onConfirm={() => confirm && review.mutate({ id: confirm.row.id, status: confirm.status })}
      />
    </>
  );
}
