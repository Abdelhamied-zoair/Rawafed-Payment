// Reads for the signed-in pages. They run in the browser with the person's own
// session, so the database access rules decide what each role gets back.
import { queryOptions } from "@tanstack/react-query";

import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";

import { cleanSearch, isRole, type Role } from "./rawafed";

export type Payment = Tables<"payments">;
export type Supplier = Tables<"suppliers">;
export type Notification = Tables<"notifications">;
export type Activity = Tables<"activity">;
export type Settings = Tables<"app_settings">;

export interface Me {
  id: string;
  email: string;
  name: string;
  role: Role;
  supplierId: string | null;
}

function fail(error: { message: string } | null): void {
  if (error) throw new Error(error.message);
}

const dayStart = (d: string) => new Date(`${d}T00:00:00`).toISOString();
const dayEnd = (d: string) => new Date(`${d}T23:59:59.999`).toISOString();

export const meQuery = (userId: string) =>
  queryOptions({
    queryKey: ["me", userId],
    staleTime: 60_000,
    queryFn: async (): Promise<Me | null> => {
      const [profile, role] = await Promise.all([
        supabase.from("profiles").select("email, name, supplier_id").eq("id", userId).maybeSingle(),
        supabase.from("user_roles").select("role").eq("user_id", userId).maybeSingle(),
      ]);
      fail(profile.error);
      fail(role.error);
      if (!profile.data || !role.data || !isRole(role.data.role)) return null;
      return {
        id: userId,
        email: profile.data.email,
        name: profile.data.name,
        role: role.data.role,
        supplierId: profile.data.supplier_id,
      };
    },
  });

export const settingsQuery = queryOptions({
  queryKey: ["settings"],
  staleTime: 5 * 60_000,
  queryFn: async (): Promise<Settings> => {
    const { data, error } = await supabase.from("app_settings").select("*").limit(1).single();
    fail(error);
    return data as Settings;
  },
});

export interface PaymentFilters {
  q?: string | undefined;
  status?: string | undefined;
  type?: string | undefined;
  from?: string | undefined;
  to?: string | undefined;
}

export const paymentsQuery = (f: PaymentFilters, page: number, pageSize: number) =>
  queryOptions({
    queryKey: ["payments", "list", f, page, pageSize],
    queryFn: async () => {
      let q = supabase
        .from("payments")
        .select("*", { count: "exact" })
        .order("created_at", { ascending: false })
        .order("id");
      if (f.status) q = q.eq("status", f.status);
      if (f.type) q = q.eq("payment_type", f.type);
      if (f.from) q = q.gte("created_at", dayStart(f.from));
      if (f.to) q = q.lte("created_at", dayEnd(f.to));
      const s = cleanSearch(f.q);
      if (s) {
        const like = `%${s}%`;
        q = q.or(
          ["request_title", "project_name", "notes", "supplier_name", "invoice_number", "request_ref", "request_description"]
            .map((c) => `${c}.ilike.${like}`)
            .join(","),
        );
      }
      const { data, error, count } = await q.range((page - 1) * pageSize, page * pageSize - 1);
      fail(error);
      const rows = data ?? [];
      const flags = new Map<string, { urgent: boolean; reminder: boolean }>();
      if (rows.length > 0) {
        const nudges = await supabase
          .from("payment_nudges")
          .select("payment_id, type")
          .in("payment_id", rows.map((r) => r.id));
        fail(nudges.error);
        for (const n of nudges.data ?? []) {
          const cur = flags.get(n.payment_id) ?? { urgent: false, reminder: false };
          if (n.type === "urgent") cur.urgent = true;
          else cur.reminder = true;
          flags.set(n.payment_id, cur);
        }
      }
      return {
        rows: rows.map((r) => ({ ...r, ...(flags.get(r.id) ?? { urgent: false, reminder: false }) })),
        total: count ?? rows.length,
      };
    },
  });

export const paymentDetailQuery = (id: string) =>
  queryOptions({
    queryKey: ["payments", "detail", id],
    queryFn: async () => {
      const [payment, notes, nudges] = await Promise.all([
        supabase.from("payments").select("*").eq("id", id).maybeSingle(),
        supabase.from("payment_notes").select("*").eq("payment_id", id).order("created_at"),
        supabase.from("payment_nudges").select("*").eq("payment_id", id).order("created_at"),
      ]);
      fail(payment.error);
      fail(notes.error);
      fail(nudges.error);
      if (!payment.data) return null;
      const supplier = await supabase.from("suppliers").select("*").eq("id", payment.data.supplier_id).maybeSingle();
      fail(supplier.error);
      return { payment: payment.data, supplier: supplier.data, notes: notes.data ?? [], nudges: nudges.data ?? [] };
    },
  });

export const pendingCountQuery = queryOptions({
  queryKey: ["payments", "pendingCount"],
  queryFn: async () => {
    const { count, error } = await supabase
      .from("payments")
      .select("id", { count: "exact", head: true })
      .eq("status", "pending");
    fail(error);
    return count ?? 0;
  },
});

export interface Stats {
  total: number;
  pending: number;
  accepted: number;
  cancel: number;
  totalAmount: number;
  pendingAmount: number;
  acceptedAmount: number;
}

export const statsQuery = (supplierId?: string) =>
  queryOptions({
    queryKey: ["payments", "stats", supplierId ?? null],
    queryFn: async (): Promise<Stats> => {
      const { data, error } = await supabase.rpc("payment_stats", supplierId ? { _supplier_id: supplierId } : {});
      fail(error);
      const r = data?.[0];
      return {
        total: Number(r?.total ?? 0),
        pending: Number(r?.pending ?? 0),
        accepted: Number(r?.accepted ?? 0),
        cancel: Number(r?.cancel ?? 0),
        totalAmount: Number(r?.total_amount ?? 0),
        pendingAmount: Number(r?.pending_amount ?? 0),
        acceptedAmount: Number(r?.accepted_amount ?? 0),
      };
    },
  });

export interface SupplierFilters {
  q?: string | undefined;
  bank?: string | undefined;
  from?: string | undefined;
  to?: string | undefined;
}

export const suppliersQuery = (f: SupplierFilters, page: number, pageSize: number) =>
  queryOptions({
    queryKey: ["suppliers", "list", f, page, pageSize],
    queryFn: async () => {
      let q = supabase
        .from("suppliers")
        .select("*", { count: "exact" })
        .order("created_at", { ascending: false })
        .order("id");
      if (f.from) q = q.gte("created_at", dayStart(f.from));
      if (f.to) q = q.lte("created_at", dayEnd(f.to));
      const bank = cleanSearch(f.bank);
      if (bank) q = q.ilike("bank_name", `%${bank}%`);
      const s = cleanSearch(f.q);
      if (s) {
        const like = `%${s}%`;
        q = q.or(
          ["supplier_name", "supplier_email", "tax_number", "contact_number", "iban_number", "supplier_address"]
            .map((c) => `${c}.ilike.${like}`)
            .join(","),
        );
      }
      const { data, error, count } = await q.range((page - 1) * pageSize, page * pageSize - 1);
      fail(error);
      return { rows: data ?? [], total: count ?? data?.length ?? 0 };
    },
  });

/** Up to eight suppliers for the pickers. */
export const supplierOptionsQuery = (search: string) =>
  queryOptions({
    queryKey: ["suppliers", "options", search],
    queryFn: async () => {
      let q = supabase.from("suppliers").select("*").order("supplier_name").limit(8);
      const s = cleanSearch(search);
      if (s) {
        const like = `%${s}%`;
        q = q.or(
          ["supplier_name", "supplier_email", "tax_number", "bank_name", "iban_number", "contact_number"]
            .map((c) => `${c}.ilike.${like}`)
            .join(","),
        );
      }
      const { data, error } = await q;
      fail(error);
      return data ?? [];
    },
  });

export const supplierQuery = (id: string) =>
  queryOptions({
    queryKey: ["suppliers", "one", id],
    queryFn: async () => {
      const { data, error } = await supabase.from("suppliers").select("*").eq("id", id).maybeSingle();
      fail(error);
      return data;
    },
  });

export const recentSuppliersQuery = queryOptions({
  queryKey: ["suppliers", "recent"],
  queryFn: async () => {
    const [rows, count] = await Promise.all([
      supabase.from("suppliers").select("*").order("created_at", { ascending: false }).limit(4),
      supabase.from("suppliers").select("id", { count: "exact", head: true }),
    ]);
    fail(rows.error);
    fail(count.error);
    return { rows: rows.data ?? [], total: count.count ?? 0 };
  },
});

export const bankCountsQuery = queryOptions({
  queryKey: ["suppliers", "banks"],
  queryFn: async () => {
    const { data, error } = await supabase.rpc("supplier_bank_counts");
    fail(error);
    return (data ?? []).map((r) => ({ bank: r.bank_name || "غير محدد", count: Number(r.suppliers) }));
  },
});

export const notificationsQuery = queryOptions({
  queryKey: ["notifications"],
  queryFn: async () => {
    const [rows, unread] = await Promise.all([
      supabase.from("notifications").select("*").order("created_at", { ascending: false }).limit(100),
      supabase.from("notifications").select("id", { count: "exact", head: true }).eq("status", "unread"),
    ]);
    fail(rows.error);
    fail(unread.error);
    return { rows: rows.data ?? [], unread: unread.count ?? 0 };
  },
});

export const activityQuery = (f: { q?: string | undefined; type?: string | undefined }, limit: number) =>
  queryOptions({
    queryKey: ["activity", f, limit],
    queryFn: async () => {
      let q = supabase
        .from("activity")
        .select("*", { count: "exact" })
        .order("created_at", { ascending: false })
        .order("id");
      if (f.type) q = q.eq("type", f.type);
      const s = cleanSearch(f.q);
      if (s) q = q.or(`text.ilike.%${s}%,actor.ilike.%${s}%`);
      const [filtered, all] = await Promise.all([
        q.range(0, limit - 1),
        supabase.from("activity").select("id", { count: "exact", head: true }),
      ]);
      fail(filtered.error);
      fail(all.error);
      return { rows: filtered.data ?? [], matching: filtered.count ?? 0, total: all.count ?? 0 };
    },
  });

export const supplierNotesQuery = queryOptions({
  queryKey: ["supplierNotes"],
  queryFn: async () => {
    const { data, error } = await supabase
      .from("supplier_notes")
      .select("id, note, created_at, suppliers(supplier_name, tax_number, bank_name, iban_number)")
      .order("created_at", { ascending: false })
      .limit(200);
    fail(error);
    return data ?? [];
  },
});

export interface UserRow {
  id: string;
  name: string;
  email: string;
  role: Role;
  supplierId: string | null;
  supplierName: string | null;
  createdAt: string;
}

export const usersQuery = queryOptions({
  queryKey: ["users"],
  queryFn: async (): Promise<UserRow[]> => {
    const [profiles, roles] = await Promise.all([
      supabase
        .from("profiles")
        .select("id, name, email, supplier_id, created_at, suppliers(supplier_name)")
        .order("created_at", { ascending: false }),
      supabase.from("user_roles").select("user_id, role"),
    ]);
    fail(profiles.error);
    fail(roles.error);
    const roleOf = new Map((roles.data ?? []).map((r) => [r.user_id, r.role]));
    return (profiles.data ?? []).flatMap((p) => {
      const role = roleOf.get(p.id);
      if (!isRole(role)) return [];
      return [
        {
          id: p.id,
          name: p.name,
          email: p.email,
          role,
          supplierId: p.supplier_id,
          supplierName: p.suppliers?.supplier_name ?? null,
          createdAt: p.created_at,
        },
      ];
    });
  },
});
