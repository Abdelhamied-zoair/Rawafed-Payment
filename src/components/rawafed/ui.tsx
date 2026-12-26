import type { LucideIcon } from "lucide-react";
import { ChevronLeft, ChevronRight, Inbox, Loader2 } from "lucide-react";
import type { ReactNode } from "react";

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button, buttonVariants } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { initials, ROLE_LABELS, STATUS_LABELS, type PaymentStatus, type Role } from "@/lib/rawafed";
import { cn } from "@/lib/utils";

export function BrandMark({ large = false }: { large?: boolean }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "inline-flex shrink-0 items-center justify-center rounded-xl bg-linear-to-br from-navy to-primary font-extrabold text-primary-foreground",
        large ? "size-12 text-2xl" : "size-9 text-lg",
      )}
    >
      ر
    </span>
  );
}

export function PageHead(props: { eyebrow: string; title: string; subtitle?: string; children?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0">
        <p className="mb-1 text-xs font-bold text-primary">{props.eyebrow}</p>
        <h1 className="text-2xl font-extrabold tracking-tight">{props.title}</h1>
        {props.subtitle ? <p className="mt-1 text-sm text-muted-foreground">{props.subtitle}</p> : null}
      </div>
      {props.children ? <div className="flex flex-wrap gap-2">{props.children}</div> : null}
    </div>
  );
}

export function Panel(props: {
  title?: string;
  icon?: LucideIcon;
  subtitle?: string;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
  flush?: boolean;
}) {
  const Icon = props.icon;
  return (
    <section className={cn("rounded-xl border bg-card shadow-panel", props.className)}>
      {props.title ? (
        <div className="flex flex-wrap items-center justify-between gap-3 border-b px-5 py-4">
          <div className="min-w-0">
            <h2 className="flex items-center gap-2 text-base font-bold">
              {Icon ? <Icon className="size-4 text-primary" aria-hidden="true" /> : null}
              {props.title}
            </h2>
            {props.subtitle ? <p className="mt-0.5 text-xs text-muted-foreground">{props.subtitle}</p> : null}
          </div>
          {props.action}
        </div>
      ) : null}
      <div className={props.flush ? "" : "p-5"}>{props.children}</div>
    </section>
  );
}

export type Tone = "neutral" | "info" | "ok" | "warn" | "err" | "purple" | "teal" | "primary";
const TONES: Record<Tone, string> = {
  neutral: "bg-secondary text-secondary-foreground",
  info: "bg-info-soft text-info",
  ok: "bg-success-soft text-success",
  warn: "bg-warning-soft text-warning",
  err: "bg-danger-soft text-danger",
  purple: "bg-purple-soft text-purple",
  teal: "bg-teal-soft text-teal",
  primary: "bg-primary-soft text-primary",
};
export const toneClass = (tone: Tone) => TONES[tone];

export function Pill({ tone, children }: { tone: Tone; children: ReactNode }) {
  return (
    <span className={cn("inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-bold whitespace-nowrap", TONES[tone])}>
      {children}
    </span>
  );
}

const STATUS_TONES: Record<PaymentStatus, Tone> = { pending: "warn", accepted: "ok", cancel: "err" };
export function StatusBadge({ status }: { status: string }) {
  const known = status === "pending" || status === "accepted" || status === "cancel";
  return <Pill tone={known ? STATUS_TONES[status] : "neutral"}>{known ? STATUS_LABELS[status] : status}</Pill>;
}

const ROLE_TONES: Record<Role, Tone> = { superuser: "purple", admin: "info", approver: "teal", user: "neutral" };
export function RoleBadge({ role }: { role: Role }) {
  return <Pill tone={ROLE_TONES[role]}>{ROLE_LABELS[role]}</Pill>;
}

export function UserAvatar({ name, className }: { name: string; className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "inline-flex size-9 shrink-0 items-center justify-center rounded-full bg-primary-soft text-xs font-bold text-primary",
        className,
      )}
    >
      {initials(name)}
    </span>
  );
}

export function EmptyState({ text, icon: Icon = Inbox }: { text: string; icon?: LucideIcon }) {
  return (
    <div className="flex flex-col items-center gap-3 px-4 py-10 text-center text-muted-foreground">
      <Icon className="size-9 opacity-50" aria-hidden="true" />
      <p className="text-sm">{text}</p>
    </div>
  );
}

export function Field(props: {
  id: string;
  label: string;
  required?: boolean;
  error?: string | undefined;
  hint?: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div className={cn("grid gap-1.5", props.className)}>
      <Label htmlFor={props.id}>
        {props.label}
        {props.required ? <span className="text-destructive"> *</span> : null}
      </Label>
      {props.children}
      {props.error ? (
        <p role="alert" className="text-xs font-medium text-destructive">
          {props.error}
        </p>
      ) : props.hint ? (
        <p className="text-xs text-muted-foreground">{props.hint}</p>
      ) : null}
    </div>
  );
}

export function Spinner() {
  return <Loader2 className="animate-spin" aria-hidden="true" />;
}

export function ConfirmDialog(props: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  message: string;
  confirmLabel: string;
  danger?: boolean;
  onConfirm: () => void;
}) {
  return (
    <AlertDialog open={props.open} onOpenChange={props.onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader className="sm:text-start">
          <AlertDialogTitle>{props.title}</AlertDialogTitle>
          <AlertDialogDescription>{props.message}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter className="gap-2 sm:justify-start sm:space-x-0">
          <AlertDialogAction
            className={props.danger ? buttonVariants({ variant: "destructive" }) : undefined}
            onClick={props.onConfirm}
          >
            {props.confirmLabel}
          </AlertDialogAction>
          <AlertDialogCancel>إلغاء</AlertDialogCancel>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

export function Pager(props: { page: number; total: number; pageSize: number; onPage: (page: number) => void }) {
  const pages = Math.max(1, Math.ceil(props.total / props.pageSize));
  if (pages <= 1) return null;
  return (
    <div className="flex items-center justify-between gap-3 border-t px-5 py-3 text-sm">
      <span className="text-muted-foreground">
        صفحة {props.page} من {pages}
      </span>
      <div className="flex gap-2">
        <Button variant="outline" size="sm" disabled={props.page <= 1} onClick={() => props.onPage(props.page - 1)}>
          <ChevronRight /> السابق
        </Button>
        <Button variant="outline" size="sm" disabled={props.page >= pages} onClick={() => props.onPage(props.page + 1)}>
          التالي <ChevronLeft />
        </Button>
      </div>
    </div>
  );
}

export function DetailItem(props: { label: string; children: ReactNode; full?: boolean; mono?: boolean }) {
  return (
    <div className={cn("rounded-lg bg-muted px-3 py-2", props.full && "sm:col-span-2")}>
      <dt className="text-xs font-semibold text-muted-foreground">{props.label}</dt>
      <dd className={cn("mt-0.5 text-sm font-medium break-words", props.mono && "ltr text-end font-mono text-xs")}>
        {props.children}
      </dd>
    </div>
  );
}

export function SectionTitle({ children }: { children: ReactNode }) {
  return <h3 className="mt-4 mb-2 text-sm font-bold text-primary first:mt-0">{children}</h3>;
}
