import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Banknote, Bell, BellOff, Building2, ChartPie, Check, CheckCheck, History, Receipt, StickyNote, Truck, Users } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { toast } from "sonner";

import { EmptyState, PageHead, Panel, Pill, toneClass, type Tone } from "@/components/rawafed/ui";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useSettings } from "@/hooks/use-settings";
import { supabase } from "@/integrations/supabase/client";
import { isManager } from "@/lib/access";
import { requirePage } from "@/lib/guard";
import { activityQuery, bankCountsQuery, notificationsQuery, statsQuery, supplierNotesQuery, usersQuery } from "@/lib/queries";
import { readStrings } from "@/lib/search";
import { cn } from "@/lib/utils";

const recentActivity = activityQuery({}, 5);

export const Route = createFileRoute("/_authenticated/reports")({
  validateSearch: (s: Record<string, unknown>): { view?: string } => readStrings(s, ["view"] as const),
  beforeLoad: ({ context }) => requirePage(context.me.role, "reports"),
  loader: ({ context }) =>
    Promise.all([
      context.queryClient.ensureQueryData(statsQuery()),
      context.queryClient.ensureQueryData(bankCountsQuery),
      context.queryClient.ensureQueryData(usersQuery),
      context.queryClient.ensureQueryData(recentActivity),
      context.queryClient.ensureQueryData(notificationsQuery),
      context.queryClient.ensureQueryData(supplierNotesQuery),
    ]),
  head: () => ({ meta: [{ title: "التقارير · روافد | Rawafed" }] }),
  component: ReportsPage,
});

const VIEWS = {
  overview: { title: "التقارير", subtitle: "نظرة شاملة على المدفوعات والمستخدمين والموردين" },
  notifications: { title: "الإشعارات", subtitle: "كل التنبيهات الواردة من النظام والمستخدمين" },
  notes: { title: "ملاحظات الموردين", subtitle: "ملاحظات مراجعة الحسابات البنكية وبيانات الموردين" },
} as const;
type View = keyof typeof VIEWS;

const ACTIVITY_LABELS: Record<string, string> = {
  payment: "مدفوعات",
  supplier: "موردون",
  user: "مستخدمون",
  auth: "دخول",
  settings: "إعدادات",
  system: "نظام",
};

function Metric(props: { label: string; value: string; note: string; icon: LucideIcon; tone: Tone }) {
  return (
    <div className="rounded-xl border bg-card p-4 shadow-panel">
      <span className={`mb-3 inline-flex size-10 items-center justify-center rounded-lg ${toneClass(props.tone)}`}>
        <props.icon className="size-5" aria-hidden="true" />
      </span>
      <p className="text-xs font-semibold text-muted-foreground">{props.label}</p>
      <p className="text-2xl font-extrabold tabular-nums">{props.value}</p>
      <p className="mt-1 text-xs text-muted-foreground">{props.note}</p>
    </div>
  );
}

function Bar(props: { label: string; color: string; count: number; max: number; note: string }) {
  const pct = props.max ? Math.max(Math.round((props.count / props.max) * 100), props.count ? 3 : 0) : 0;
  return (
    <div className="grid grid-cols-[7rem_minmax(0,1fr)_auto] items-center gap-3 text-sm">
      <span className="flex min-w-0 items-center gap-2">
        <span className={cn("size-2 shrink-0 rounded-full", props.color)} />
        <span className="truncate">{props.label}</span>
      </span>
      <span className="h-2.5 overflow-hidden rounded-full bg-muted">
        <span className={cn("block h-full rounded-full", props.color)} style={{ width: `${pct}%` }} />
      </span>
      <span className="font-semibold whitespace-nowrap tabular-nums">
        {props.count} <small className="font-normal text-muted-foreground">· {props.note}</small>
      </span>
    </div>
  );
}

function ReportsPage() {
  const search = Route.useSearch();
  const view: View = search.view === "notifications" || search.view === "notes" ? search.view : "overview";
  const { data: notifications } = useSuspenseQuery(notificationsQuery);

  return (
    <>
      <PageHead eyebrow="التحليلات" title={VIEWS[view].title} subtitle={VIEWS[view].subtitle} />
      <div className="mb-5 flex flex-wrap gap-2">
        {(
          [
            ["overview", "نظرة عامة", ChartPie],
            ["notifications", "الإشعارات", Bell],
            ["notes", "ملاحظات الموردين", StickyNote],
          ] as const
        ).map(([id, label, Icon]) => (
          <Button key={id} variant={view === id ? "default" : "outline"} size="sm" asChild>
            <Link to="/reports" search={id === "overview" ? {} : { view: id }} aria-current={view === id ? "page" : undefined}>
              <Icon /> {label}
              {id === "notifications" && notifications.unread ? (
                <span className="rounded-full bg-destructive px-1.5 text-[10px] font-bold text-destructive-foreground">{notifications.unread}</span>
              ) : null}
            </Link>
          </Button>
        ))}
      </div>
      {view === "overview" ? <Overview /> : view === "notifications" ? <Notifications /> : <Notes />}
    </>
  );
}

function Overview() {
  const { money, dateTime } = useSettings();
  const { data: stats } = useSuspenseQuery(statsQuery());
  const { data: banks } = useSuspenseQuery(bankCountsQuery);
  const { data: users } = useSuspenseQuery(usersQuery);
  const { data: activity } = useSuspenseQuery(recentActivity);
  const suppliers = banks.reduce((sum, b) => sum + b.count, 0);
  const topBanks = banks.slice(0, 6);
  const maxBank = topBanks[0]?.count ?? 0;
  const bankColors = ["bg-primary", "bg-teal", "bg-purple", "bg-info", "bg-warning", "bg-muted-foreground"];

  return (
    <div className="grid gap-5">
      <section className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        <Metric label="طلبات الدفع" value={String(stats.total)} note={`${money(stats.totalAmount)} إجمالي المبالغ`} icon={Receipt} tone="primary" />
        <Metric label="مبالغ معلقة" value={money(stats.pendingAmount)} note={`${stats.pending} طلب بانتظار الاعتماد`} icon={Banknote} tone="warn" />
        <Metric label="الموردون" value={String(suppliers)} note={`${banks.length} بنوك مختلفة`} icon={Truck} tone="teal" />
        <Metric label="المستخدمون" value={String(users.length)} note={`${users.filter((u) => isManager(u.role)).length} حسابات إدارية`} icon={Users} tone="purple" />
      </section>
      <div className="grid gap-5 xl:grid-cols-2">
        <Panel title="توزيع الطلبات حسب الحالة" icon={ChartPie} action={<Pill tone="primary">{stats.total} طلب</Pill>}>
          <div className="grid gap-3">
            <Bar label="معلق" color="bg-warning" count={stats.pending} max={stats.total} note={money(stats.pendingAmount)} />
            <Bar label="مكتمل" color="bg-success" count={stats.accepted} max={stats.total} note={money(stats.acceptedAmount)} />
            <Bar label="مرفوض" color="bg-danger" count={stats.cancel} max={stats.total} note={money(stats.totalAmount - stats.pendingAmount - stats.acceptedAmount)} />
          </div>
        </Panel>
        <Panel title="الموردون حسب البنك" icon={Building2}>
          {topBanks.length === 0 ? (
            <EmptyState text="لا يوجد موردون لعرض التوزيع." icon={Building2} />
          ) : (
            <div className="grid gap-3">
              {topBanks.map((b, i) => (
                <Bar key={b.bank} label={b.bank} color={bankColors[i % bankColors.length] ?? "bg-primary"} count={b.count} max={maxBank} note={`${b.count} مورد`} />
              ))}
            </div>
          )}
        </Panel>
      </div>
      <Panel
        title="آخر النشاط"
        icon={History}
        action={
          <Link to="/history" className="text-sm font-semibold text-primary hover:underline">
            السجل الكامل
          </Link>
        }
      >
        {activity.rows.length === 0 ? (
          <EmptyState text="لا يوجد نشاط مسجل بعد." icon={History} />
        ) : (
          <div className="grid gap-3">
            {activity.rows.map((a) => (
              <div key={a.id} className="border-b pb-3 last:border-b-0 last:pb-0">
                <p className="text-sm font-semibold">{a.text}</p>
                <p className="mt-1 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                  <Pill tone="neutral">{ACTIVITY_LABELS[a.type] ?? a.type}</Pill>
                  <span className="ltr">{a.actor}</span>
                  <span>{dateTime(a.created_at)}</span>
                </p>
              </div>
            ))}
          </div>
        )}
      </Panel>
    </div>
  );
}

function Notifications() {
  const { dateTime } = useSettings();
  const queryClient = useQueryClient();
  const { data } = useSuspenseQuery(notificationsQuery);
  const markRead = useMutation({
    mutationFn: async (id: string | null) => {
      let q = supabase.from("notifications").update({ status: "read" }).eq("status", "unread");
      if (id) q = q.eq("id", id);
      const { error } = await q;
      if (error) throw new Error(error.message);
      return id;
    },
    onSuccess: (id) => {
      if (!id) toast.success("تم تحديد جميع الإشعارات كمقروءة.");
      void queryClient.invalidateQueries({ queryKey: ["notifications"] });
    },
    onError: () => toast.error("تعذّر تحديث الإشعارات."),
  });

  return (
    <Panel
      title="الإشعارات"
      icon={Bell}
      subtitle={`${data.rows.length} إشعار · ${data.unread} غير مقروء`}
      flush
      action={
        <Button variant="outline" size="sm" disabled={!data.unread || markRead.isPending} onClick={() => markRead.mutate(null)}>
          <CheckCheck /> تحديد الكل كمقروء
        </Button>
      }
    >
      {data.rows.length === 0 ? (
        <EmptyState text="لا توجد إشعارات." icon={BellOff} />
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="text-start">العنوان</TableHead>
              <TableHead className="text-start">المرسل</TableHead>
              <TableHead className="hidden text-start md:table-cell">الوقت</TableHead>
              <TableHead className="text-start">الحالة</TableHead>
              <TableHead className="text-start">إجراء</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {data.rows.map((n) => {
              const read = n.status === "read";
              return (
                <TableRow key={n.id}>
                  <TableCell className="font-semibold">{n.title}</TableCell>
                  <TableCell>{n.from_name}</TableCell>
                  <TableCell className="hidden tabular-nums md:table-cell">{dateTime(n.created_at)}</TableCell>
                  <TableCell>
                    <Pill tone={read ? "neutral" : "info"}>{read ? "مقروء" : "جديد"}</Pill>
                  </TableCell>
                  <TableCell>
                    {read ? (
                      <span className="text-xs text-muted-foreground">—</span>
                    ) : (
                      <Button variant="outline" size="sm" onClick={() => markRead.mutate(n.id)}>
                        <Check /> تحديد كمقروء
                      </Button>
                    )}
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      )}
    </Panel>
  );
}

function Notes() {
  const { date } = useSettings();
  const { data } = useSuspenseQuery(supplierNotesQuery);
  return (
    <Panel title="ملاحظات الموردين" icon={StickyNote} subtitle="تُضاف الملاحظة من تفاصيل المورد في دليل الموردين" flush>
      {data.length === 0 ? (
        <EmptyState text="لا توجد ملاحظات على الموردين." icon={StickyNote} />
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="text-start">المورد</TableHead>
              <TableHead className="text-start">الرقم الضريبي</TableHead>
              <TableHead className="hidden text-start lg:table-cell">البنك</TableHead>
              <TableHead className="hidden text-start lg:table-cell">الآيبان</TableHead>
              <TableHead className="text-start">الملاحظة</TableHead>
              <TableHead className="hidden text-start md:table-cell">التاريخ</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {data.map((n) => (
              <TableRow key={n.id}>
                <TableCell className="font-semibold">{n.suppliers?.supplier_name ?? "—"}</TableCell>
                <TableCell className="ltr text-end font-mono text-xs">{n.suppliers?.tax_number ?? "—"}</TableCell>
                <TableCell className="hidden lg:table-cell">{n.suppliers?.bank_name ?? "—"}</TableCell>
                <TableCell className="ltr hidden text-end font-mono text-xs lg:table-cell">{n.suppliers?.iban_number ?? "—"}</TableCell>
                <TableCell>{n.note}</TableCell>
                <TableCell className="hidden tabular-nums md:table-cell">{date(n.created_at)}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </Panel>
  );
}
