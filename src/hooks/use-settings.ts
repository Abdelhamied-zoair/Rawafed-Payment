import { useSuspenseQuery } from "@tanstack/react-query";
import { useMemo } from "react";

import { settingsQuery } from "@/lib/queries";
import { formatDate, formatDateTime, formatMoney } from "@/lib/rawafed";

/** System settings plus formatters bound to the chosen currency and date format. */
export function useSettings() {
  const { data } = useSuspenseQuery(settingsQuery);
  return useMemo(
    () => ({
      settings: data,
      money: (n: number | string | null | undefined) => formatMoney(n, data.currency),
      date: (iso: string | null | undefined) => formatDate(iso, data.date_format),
      dateTime: (iso: string | null | undefined) => formatDateTime(iso, data.date_format),
    }),
    [data],
  );
}
