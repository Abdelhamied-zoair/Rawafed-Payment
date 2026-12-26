import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { History, Trash2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { ConfirmDialog, EmptyState, Field, PageHead, Panel, Pill } from "@/components/rawafed/ui";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useSettings } from "@/hooks/use-settings";
import { supabase } from "@/integrations/supabase/client";
import { requirePage } from "@/lib/guard";
import { activityQuery } from "@/lib/queries";
import { readStrings } from "@/lib/search";

const LABELS: Record<string, string> = {
  payment: "مدفوعات",
  supplier: "موردون",
  user: "مستخدمون",
  auth: "دخول",
  settings: "إعدادات",
  system: "نظام",
};
const ALL = "all";
const STEP = 50;

export const Route = createFileRoute("/_authenticated/history")({
  validateSearch: (s: Record<string, unknown>): { q?: string; type?: string } => readStrings(s, ["q", "type"] as const),
  beforeLoad: ({ context }) => requirePage(context.me.role, "history"),
  head: () => ({ meta: [{ title: "سجل النشاط · روافد | Rawafed" }] }),
  component: HistoryPage,
});

function HistoryPage() {
  const { dateTime } = useSettings();
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const queryClient = useQueryClient();
  const [limit, setLimit] = useState(STEP);
  const [confirm, setConfirm] = useState(false);
  const { data, isPending } = useQuery(activityQuery(search, limit));

  const clear = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from("activity").delete().gte("created_at", "1970-01-01");
      if (error) throw new Error(error.message);
    },
    onSuccess: () => {
      toast.success("تم مسح سجل النشاط.");
      void queryClient.invalidateQueries({ queryKey: ["activity"] });
    },
    onError: () => toast.error("تعذّر مسح السجل."),
  });

  const setFilter = (patch: { q?: string; type?: string }) => {
    const next = { ...search, ...patch };
    const out: { q?: string; type?: string } = {};
    if (next.q) out.q = next.q;
    if (next.type) out.type = next.type;
    void navigate({ to: ".", search: out, replace: true });
  };

  return (
    <>
      <PageHead eyebrow="المدفوعات" title="سجل النشاط" subtitle="كل عملية إنشاء أو اعتماد أو رفض أو دخول تُسجَّل هنا.">
        <Button variant="destructive" onClick={() => setConfirm(true)} disabled={!data?.total}>
          <Trash2 /> مسح السجل
        </Button>
      </PageHead>

      <Panel className="mb-5">
        <div className="grid gap-4 md:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
          <Field id="hq" label="بحث">
            <Input id="hq" value={search.q ?? ""} onChange={(e) => setFilter({ q: e.target.value })} placeholder="نص الحدث أو المستخدم" />
          </Field>
          <Field id="htype" label="النوع">
            <Select value={search.type ?? ALL} onValueChange={(v) => setFilter({ type: v === ALL ? "" : v })}>
              <SelectTrigger id="htype">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={ALL}>كل الأنواع</SelectItem>
                {Object.entries(LABELS).map(([k, label]) => (
                  <SelectItem key={k} value={k}>
                    {label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
        </div>
      </Panel>

      <Panel title="الأحداث" icon={History} subtitle={data ? `${data.matching} من ${data.total} حدث` : "جارٍ التحميل…"}>
        {!data || data.rows.length === 0 ? (
          <EmptyState text={isPending ? "جارٍ التحميل…" : "لا توجد أحداث تطابق البحث."} icon={History} />
        ) : (
          <div className="grid gap-3">
            {data.rows.map((a) => (
              <div key={a.id} className="border-b pb-3 last:border-b-0 last:pb-0">
                <p className="text-sm font-semibold">{a.text}</p>
                <p className="mt-1 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                  <Pill tone="neutral">{LABELS[a.type] ?? a.type}</Pill>
                  <span className="ltr">{a.actor}</span>
                  <span>{dateTime(a.created_at)}</span>
                </p>
              </div>
            ))}
            {data.rows.length < data.matching ? (
              <Button variant="outline" onClick={() => setLimit((l) => l + STEP)}>
                عرض المزيد
              </Button>
            ) : null}
          </div>
        )}
      </Panel>

      <ConfirmDialog
        open={confirm}
        onOpenChange={setConfirm}
        title="مسح سجل النشاط"
        message="سيتم حذف كل الأحداث المسجلة. لا يمكن التراجع."
        confirmLabel="مسح السجل"
        danger
        onConfirm={() => clear.mutate()}
      />
    </>
  );
}
