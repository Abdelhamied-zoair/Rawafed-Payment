import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { supabase } from "@/integrations/supabase/client";

/** Approve or reject a pending request. The database refuses anyone who is not a reviewer. */
export function useReviewPayment() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: { id: string; status: "accepted" | "cancel" }) => {
      const { data, error } = await supabase
        .from("payments")
        .update({ status: input.status })
        .eq("id", input.id)
        .eq("status", "pending")
        .select("id");
      if (error) throw new Error(error.message);
      if (!data || data.length === 0) throw new Error("not updated");
      return input.status;
    },
    onSuccess: (status) => {
      toast.success(status === "accepted" ? "تم اعتماد الطلب بنجاح." : "تم رفض الطلب بنجاح.");
      void queryClient.invalidateQueries({ queryKey: ["payments"] });
      void queryClient.invalidateQueries({ queryKey: ["activity"] });
    },
    onError: () => toast.error("تعذّر تحديث الطلب. ربما تمت مراجعته من قبل."),
  });
}
