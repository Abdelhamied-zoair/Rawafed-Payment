import { createServerFn } from "@tanstack/react-start";
import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { Database } from "@/integrations/supabase/types";

import { isRole, MIN_PASSWORD_LENGTH, ROLES } from "./rawafed";
import {
  countSuperusers,
  createAccount,
  createFirstAdmin,
  deleteAccount,
  renameSelf,
  updateAccount,
  type Actor,
} from "./users.server";

const name = z.string().trim().min(2).max(60);
const email = z.string().trim().toLowerCase().email().max(120);
const password = z.string().min(MIN_PASSWORD_LENGTH).max(72);
const supplierId = z.string().uuid().nullable();

// The caller's role is read with the caller's own session, never with the privileged client.
async function loadActor(supabase: SupabaseClient<Database>, userId: string): Promise<Actor> {
  const [{ data: role }, { data: profile }] = await Promise.all([
    supabase.from("user_roles").select("role").eq("user_id", userId).maybeSingle(),
    supabase.from("profiles").select("email").eq("id", userId).maybeSingle(),
  ]);
  if (!role || !profile || !isRole(role.role)) throw new Error("Unauthorized: no role");
  return { id: userId, email: profile.email, role: role.role };
}

/** Public: only says whether the first system admin still has to be created. */
export const getSetupState = createServerFn({ method: "GET" }).handler(async () => {
  return { needsSetup: (await countSuperusers()) === 0 };
});

/** Public, but works only while no system admin exists. */
export const setupFirstAdmin = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ name, email, password }).parse(d))
  .handler(async ({ data }) => createFirstAdmin(data));

export const createUser = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ name, email, password, role: z.enum(ROLES), supplierId }).parse(d))
  .handler(async ({ data, context }) =>
    createAccount(await loadActor(context.supabase, context.userId), data),
  );

export const updateUser = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z
      .object({ id: z.string().uuid(), name, email, password: password.nullable(), role: z.enum(ROLES), supplierId })
      .parse(d),
  )
  .handler(async ({ data, context }) => {
    const { id, ...rest } = data;
    return updateAccount(await loadActor(context.supabase, context.userId), id, rest);
  });

export const deleteUser = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) =>
    deleteAccount(await loadActor(context.supabase, context.userId), data.id),
  );

export const updateMyName = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ name }).parse(d))
  .handler(async ({ data, context }) =>
    renameSelf(await loadActor(context.supabase, context.userId), data.name),
  );
