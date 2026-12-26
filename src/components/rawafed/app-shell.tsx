import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, Outlet, useLocation, useNavigate, type LinkProps } from "@tanstack/react-router";
import type { LucideIcon } from "lucide-react";
import {
  Bell,
  ChartPie,
  CheckCircle2,
  ChevronDown,
  Clock,
  FilePlus2,
  History,
  Home,
  LogOut,
  Menu,
  Moon,
  Receipt,
  Search,
  Settings,
  StickyNote,
  Sun,
  Truck,
  UserPlus,
  Users,
  XCircle,
} from "lucide-react";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { useMe } from "@/hooks/use-me";
import { useSettings } from "@/hooks/use-settings";
import { useSignOut } from "@/hooks/use-sign-out";
import { useTheme } from "@/hooks/use-theme";
import { supabase } from "@/integrations/supabase/client";
import { isManager, landingFor } from "@/lib/access";
import { notificationsQuery, pendingCountQuery } from "@/lib/queries";
import { ROLE_LABELS } from "@/lib/rawafed";
import { cn } from "@/lib/utils";

import { BrandMark, ConfirmDialog, RoleBadge, UserAvatar } from "./ui";

interface NavItem {
  id: string;
  label: string;
  icon: LucideIcon;
  link: LinkProps;
  count?: number;
  tone?: "warn" | "err";
}
interface NavGroup {
  label: string;
  items: NavItem[];
}

function useActiveId(): string {
  const location = useLocation();
  const search = location.search as Record<string, unknown>;
  const path = location.pathname;
  if (path.startsWith("/requests")) {
    const status = search["status"];
    return status === "pending" || status === "accepted" || status === "cancel" ? status : "requests";
  }
  if (path.startsWith("/reports")) {
    const view = search["view"];
    return view === "notifications" ? "report-notif" : view === "notes" ? "report-notes" : "report";
  }
  return path.replace(/^\//, "");
}

function NavList({ groups, onNavigate }: { groups: NavGroup[]; onNavigate?: () => void }) {
  const active = useActiveId();
  return (
    <nav aria-label="القائمة الرئيسية" className="grid gap-5 p-3">
      {groups.map((group) => (
        <div key={group.label}>
          <p className="mb-1.5 px-3 text-[11px] font-bold text-muted-foreground">{group.label}</p>
          <div className="grid gap-0.5">
            {group.items.map((item) => {
              const isActive = item.id === active;
              return (
                <Link
                  key={item.id}
                  {...item.link}
                  {...(onNavigate ? { onClick: onNavigate } : {})}
                  aria-current={isActive ? "page" : undefined}
                  className={cn(
                    "relative flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-semibold text-sidebar-foreground/80 transition-colors hover:bg-sidebar-accent hover:text-sidebar-accent-foreground",
                    isActive &&
                      "bg-sidebar-accent text-sidebar-primary before:absolute before:inset-y-1.5 before:start-0 before:w-[3px] before:rounded-full before:bg-sidebar-primary",
                  )}
                >
                  <item.icon className="size-4 shrink-0" aria-hidden="true" />
                  <span className="min-w-0 flex-1 truncate">{item.label}</span>
                  {item.count ? (
                    <span
                      className={cn(
                        "rounded-full px-2 text-xs font-bold",
                        item.tone === "err" ? "bg-danger-soft text-danger" : "bg-warning-soft text-warning",
                      )}
                    >
                      {item.count}
                    </span>
                  ) : null}
                </Link>
              );
            })}
          </div>
        </div>
      ))}
    </nav>
  );
}

export function AppShell() {
  const me = useMe();
  const { dateTime } = useSettings();
  const { dark, setDark } = useTheme();
  const signOut = useSignOut();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [drawer, setDrawer] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [confirmLogout, setConfirmLogout] = useState(false);
  const [search, setSearch] = useState("");

  const manager = isManager(me.role);
  const { data: pending = 0 } = useQuery(pendingCountQuery);
  const { data: notifications } = useQuery(notificationsQuery);
  const unread = notifications?.unread ?? 0;

  const markRead = useMutation({
    mutationFn: async (id: string | null) => {
      let q = supabase.from("notifications").update({ status: "read" }).eq("status", "unread");
      if (id) q = q.eq("id", id);
      const { error } = await q;
      if (error) throw new Error(error.message);
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["notifications"] }),
    onError: () => toast.error("تعذّر تحديث الإشعارات."),
  });

  const pendingItem: NavItem = {
    id: "pending",
    label: me.role === "admin" || me.role === "superuser" ? "المعلقة" : "الطلبات المعلقة",
    icon: Clock,
    link: { to: "/requests", search: { status: "pending" } },
    count: pending,
    tone: "warn",
  };
  let groups: NavGroup[];
  if (me.role === "user") {
    groups = [
      {
        label: "طلبات المورد",
        items: [
          { id: "new-request", label: "إنشاء طلب دفعة", icon: FilePlus2, link: { to: "/new-request" } },
          pendingItem,
          { id: "cancel", label: "الطلبات المرفوضة", icon: XCircle, link: { to: "/requests", search: { status: "cancel" } } },
        ],
      },
    ];
  } else if (me.role === "approver") {
    groups = [
      {
        label: "مراجعة الدفعات",
        items: [
          pendingItem,
          { id: "requests", label: "كل الطلبات", icon: Receipt, link: { to: "/requests" } },
          { id: "accepted", label: "المعتمدة", icon: CheckCircle2, link: { to: "/requests", search: { status: "accepted" } } },
          { id: "cancel", label: "المرفوضة", icon: XCircle, link: { to: "/requests", search: { status: "cancel" } } },
        ],
      },
    ];
  } else {
    groups = [
      { label: "عام", items: [{ id: "home", label: "لوحة التحكم", icon: Home, link: { to: "/home" } }] },
      {
        label: "العمليات",
        items: [
          { id: "new-request", label: "طلب دفعة جديد", icon: FilePlus2, link: { to: "/new-request" } },
          { id: "new-supplier", label: "إضافة مورد", icon: UserPlus, link: { to: "/new-supplier" } },
        ],
      },
      {
        label: "المدفوعات",
        items: [
          { id: "requests", label: "كل الطلبات", icon: Receipt, link: { to: "/requests" } },
          pendingItem,
          { id: "accepted", label: "المكتملة", icon: CheckCircle2, link: { to: "/requests", search: { status: "accepted" } } },
          { id: "cancel", label: "المرفوضة", icon: XCircle, link: { to: "/requests", search: { status: "cancel" } } },
          { id: "history", label: "سجل النشاط", icon: History, link: { to: "/history" } },
        ],
      },
      { label: "الموردون", items: [{ id: "suppliers", label: "دليل الموردين", icon: Truck, link: { to: "/suppliers" } }] },
      {
        label: "التحليلات",
        items: [
          { id: "report", label: "التقارير", icon: ChartPie, link: { to: "/reports" } },
          { id: "report-notif", label: "الإشعارات", icon: Bell, link: { to: "/reports", search: { view: "notifications" } }, count: unread, tone: "err" },
          { id: "report-notes", label: "ملاحظات الموردين", icon: StickyNote, link: { to: "/reports", search: { view: "notes" } } },
        ],
      },
      {
        label: "الإدارة",
        items: [
          { id: "users", label: "المستخدمون", icon: Users, link: { to: "/users" } },
          { id: "settings", label: "الإعدادات", icon: Settings, link: { to: "/settings" } },
        ],
      },
    ];
  }

  const sidebarFoot = (
    <div className="border-t p-3">
      <div className="mb-2 flex items-center gap-3 px-1">
        <UserAvatar name={me.name} />
        <div className="min-w-0">
          <p className="truncate text-sm font-bold">{me.name}</p>
          <p className="truncate text-xs text-muted-foreground">{ROLE_LABELS[me.role]}</p>
        </div>
      </div>
      <Button variant="ghost" className="w-full justify-start" onClick={() => setConfirmLogout(true)}>
        <LogOut /> تسجيل الخروج
      </Button>
    </div>
  );

  function submitSearch(e: FormEvent) {
    e.preventDefault();
    const q = search.trim();
    void navigate({ to: "/requests", search: q ? { q } : {} });
  }

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <header className="sticky top-0 z-30 flex h-16 items-center gap-3 border-b bg-card px-4">
        <Button variant="ghost" size="icon" className="lg:hidden" aria-label="فتح القائمة الجانبية" onClick={() => setDrawer(true)}>
          <Menu />
        </Button>
        <Button
          variant="ghost"
          size="icon"
          className="hidden lg:inline-flex"
          aria-label={collapsed ? "فتح القائمة الجانبية" : "إغلاق القائمة الجانبية"}
          aria-expanded={!collapsed}
          onClick={() => setCollapsed((v) => !v)}
        >
          <Menu />
        </Button>
        <Link to={landingFor(me.role)} className="flex min-w-0 items-center gap-2.5" aria-label="روافد | Rawafed">
          <BrandMark />
          <span className="hidden min-w-0 sm:grid">
            <strong className="text-base leading-tight font-extrabold">روافد</strong>
            <small className="truncate text-[11px] text-muted-foreground">Rawafed · المدفوعات والموردون</small>
          </span>
        </Link>
        {manager ? (
          <form role="search" onSubmit={submitSearch} className="relative mx-auto hidden w-full max-w-md md:block">
            <Search className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="ابحث في الطلبات أو المشاريع…"
              aria-label="بحث عام في الطلبات"
              className="h-10 w-full rounded-lg border border-input bg-background ps-9 pe-3 text-sm outline-hidden focus-visible:ring-3 focus-visible:ring-ring/25"
            />
          </form>
        ) : (
          <span className="flex-1" />
        )}
        <div className="ms-auto flex items-center gap-1">
          <Button variant="ghost" size="icon" aria-label={dark ? "تفعيل الوضع الفاتح" : "تفعيل الوضع الداكن"} onClick={() => setDark(!dark)}>
            {dark ? <Sun /> : <Moon />}
          </Button>
          <Popover>
            <PopoverTrigger asChild>
              <Button variant="ghost" size="icon" className="relative" aria-label="الإشعارات">
                <Bell />
                {unread ? (
                  <span className="absolute -top-0.5 -end-0.5 min-w-4.5 rounded-full bg-destructive px-1 text-center text-[10px] leading-4.5 font-bold text-destructive-foreground">
                    {unread}
                  </span>
                ) : null}
              </Button>
            </PopoverTrigger>
            <PopoverContent align="end" className="w-80 p-0">
              <div className="flex items-center justify-between border-b px-4 py-3">
                <strong className="text-sm">الإشعارات</strong>
                {unread ? (
                  <button type="button" className="text-xs font-semibold text-primary hover:underline" onClick={() => markRead.mutate(null)}>
                    تحديد الكل كمقروء
                  </button>
                ) : null}
              </div>
              <div className="max-h-80 overflow-y-auto">
                {(notifications?.rows ?? []).slice(0, 6).map((n) => (
                  <button
                    key={n.id}
                    type="button"
                    onClick={() => n.status !== "read" && markRead.mutate(n.id)}
                    className="flex w-full items-start gap-2.5 border-b px-4 py-3 text-start last:border-b-0 hover:bg-accent"
                  >
                    <span className={cn("mt-2 size-2 shrink-0 rounded-full", n.status === "read" ? "bg-border" : "bg-primary")} />
                    <span className="grid min-w-0">
                      <strong className="text-sm font-semibold">{n.title}</strong>
                      <small className="text-xs text-muted-foreground">
                        {n.from_name} · {dateTime(n.created_at)}
                      </small>
                    </span>
                  </button>
                ))}
                {notifications && notifications.rows.length === 0 ? (
                  <p className="px-4 py-6 text-center text-sm text-muted-foreground">لا توجد إشعارات.</p>
                ) : null}
              </div>
              {manager ? (
                <div className="border-t px-4 py-2.5">
                  <Link to="/reports" search={{ view: "notifications" }} className="text-sm font-semibold text-primary hover:underline">
                    عرض كل الإشعارات
                  </Link>
                </div>
              ) : null}
            </PopoverContent>
          </Popover>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" className="h-11 gap-2 px-2" aria-label="قائمة المستخدم">
                <UserAvatar name={me.name} />
                <span className="hidden text-start md:grid">
                  <strong className="text-sm leading-tight">{me.name}</strong>
                  <span className="text-[11px] font-normal text-muted-foreground">{ROLE_LABELS[me.role]}</span>
                </span>
                <ChevronDown className="hidden opacity-60 md:block" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-64">
              <DropdownMenuLabel className="grid gap-1.5 font-normal">
                <strong>{me.name}</strong>
                <span className="ltr text-end text-xs text-muted-foreground">{me.email}</span>
                <span>
                  <RoleBadge role={me.role} />
                </span>
              </DropdownMenuLabel>
              <DropdownMenuSeparator />
              {manager ? (
                <>
                  <DropdownMenuItem asChild>
                    <Link to="/home">
                      <Home /> لوحة التحكم
                    </Link>
                  </DropdownMenuItem>
                  <DropdownMenuItem asChild>
                    <Link to="/settings">
                      <Settings /> الإعدادات
                    </Link>
                  </DropdownMenuItem>
                  <DropdownMenuItem asChild>
                    <Link to="/users">
                      <Users /> المستخدمون
                    </Link>
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                </>
              ) : null}
              <DropdownMenuItem className="text-destructive focus:text-destructive" onSelect={() => setConfirmLogout(true)}>
                <LogOut /> تسجيل الخروج
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </header>

      <div className="flex flex-1">
        <aside
          aria-label="القائمة الجانبية"
          className={cn(
            "sticky top-16 hidden h-[calc(100vh-4rem)] w-64 shrink-0 flex-col border-e bg-sidebar",
            !collapsed && "lg:flex",
          )}
        >
          <div className="flex-1 overflow-y-auto">
            <NavList groups={groups} />
          </div>
          {sidebarFoot}
        </aside>
        <div className="flex min-w-0 flex-1 flex-col">
          <main className="mx-auto w-full max-w-7xl flex-1 p-4 md:p-6">
            <Outlet />
          </main>
          <footer className="flex flex-wrap justify-between gap-2 border-t px-6 py-4 text-xs text-muted-foreground">
            <span>
              © {new Date().getFullYear()} جميع الحقوق محفوظة لـ <strong>روافد | Rawafed</strong>
            </span>
            <span>روافد | Rawafed</span>
          </footer>
        </div>
      </div>

      <Sheet open={drawer} onOpenChange={setDrawer}>
        <SheetContent side="right" className="flex w-72 flex-col gap-0 bg-sidebar p-0">
          <SheetHeader className="border-b p-4 text-start">
            <SheetTitle className="flex items-center gap-2.5">
              <BrandMark /> روافد
            </SheetTitle>
          </SheetHeader>
          <div className="flex-1 overflow-y-auto">
            <NavList groups={groups} onNavigate={() => setDrawer(false)} />
          </div>
          {sidebarFoot}
        </SheetContent>
      </Sheet>

      <ConfirmDialog
        open={confirmLogout}
        onOpenChange={setConfirmLogout}
        title="تسجيل الخروج"
        message="هل تريد تسجيل الخروج من الحساب؟ ستحتاج إلى تسجيل الدخول مرة أخرى."
        confirmLabel="خروج"
        danger
        onConfirm={() => void signOut()}
      />
    </div>
  );
}
