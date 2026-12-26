import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

import { signInvoice, storeInvoice } from "./invoices.server";
import { INVOICE_MIME_TYPES, MAX_INVOICE_BYTES } from "./rawafed";

/** Attaches the invoice image to a request the caller has just created. */
export const uploadInvoice = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z
      .object({
        paymentId: z.string().uuid(),
        fileName: z.string().min(1).max(200),
        contentType: z.string().refine((t) => INVOICE_MIME_TYPES.includes(t)),
        base64: z.string().min(1).max(Math.ceil(MAX_INVOICE_BYTES / 3) * 4 + 4),
      })
      .parse(d),
  )
  .handler(async ({ data, context }) => {
    // Read through the caller's session: they must see the request and own it.
    const { data: payment } = await context.supabase
      .from("payments")
      .select("id, owner_id, invoice_image_path")
      .eq("id", data.paymentId)
      .maybeSingle();
    if (!payment || payment.owner_id !== context.userId || payment.invoice_image_path)
      return { ok: false as const };
    const bytes = Uint8Array.from(atob(data.base64), (c) => c.charCodeAt(0));
    if (bytes.byteLength > MAX_INVOICE_BYTES) return { ok: false as const };
    const ok = await storeInvoice(payment.id, data.fileName, data.contentType, bytes);
    return { ok };
  });

/** A short-lived link to the invoice image of a request the caller may see. */
export const getInvoiceLink = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ paymentId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { data: payment } = await context.supabase
      .from("payments")
      .select("invoice_image_path")
      .eq("id", data.paymentId)
      .maybeSingle();
    if (!payment?.invoice_image_path) return { path: null };
    return { path: await signInvoice(payment.invoice_image_path) };
  });
