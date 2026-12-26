import { createFileRoute, redirect } from "@tanstack/react-router";

import { AppShell } from "@/components/rawafed/app-shell";
import { supabase } from "@/integrations/supabase/client";
import { meQuery, settingsQuery } from "@/lib/queries";

// Sign-in gate for every page under this folder. The session lives in the browser,
// so the gate is client-only; the database re-checks every read and write.
export const Route = createFileRoute("/_authenticated")({
  ssr: false,
  beforeLoad: async ({ context }) => {
    const { data } = await supabase.auth.getUser();
    if (!data.user) throw redirect({ to: "/auth" });
    const me = await context.queryClient.ensureQueryData(meQuery(data.user.id));
    if (!me) {
      // Signed in but no account record (for example, deleted by the admin).
      await supabase.auth.signOut();
      throw redirect({ to: "/auth" });
    }
    return { me };
  },
  loader: ({ context }) => context.queryClient.ensureQueryData(settingsQuery),
  component: AppShell,
});
