import { supabase } from "@/lib/supabase/client";

export function resolveMediaUrl(filePath: string): string {
  if (!filePath) return "";
  if (/^https?:\/\//i.test(filePath)) {
    return filePath;
  }

  const normalized = filePath.replace(/^\/+/, "");
  return supabase.storage.from("event-photos").getPublicUrl(normalized).data
    .publicUrl;
}
