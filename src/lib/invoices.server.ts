// Invoice images live in a private bucket; only these helpers touch it.
import { supabaseAdmin } from "@/integrations/supabase/client.server";

const BUCKET = "invoices";
const EXTENSIONS: Record<string, string> = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/webp": "webp",
  "image/gif": "gif",
};

export async function storeInvoice(paymentId: string, fileName: string, contentType: string, bytes: Uint8Array) {
  const path = `${paymentId}/invoice.${EXTENSIONS[contentType] ?? "bin"}`;
  const upload = await supabaseAdmin.storage.from(BUCKET).upload(path, bytes, { contentType, upsert: true });
  if (upload.error) {
    console.error("[invoices] upload failed:", upload.error.message);
    return false;
  }
  const { error } = await supabaseAdmin
    .from("payments")
    .update({ invoice_image_path: path, invoice_image_name: fileName })
    .eq("id", paymentId);
  if (error) console.error("[invoices] payment update failed:", error.message);
  return !error;
}

/** Returns the signed path (without the backend origin) or null. */
export async function signInvoice(path: string): Promise<string | null> {
  const { data, error } = await supabaseAdmin.storage.from(BUCKET).createSignedUrl(path, 300);
  if (error || !data) return null;
  const url = new URL(data.signedUrl);
  return url.pathname + url.search;
}
