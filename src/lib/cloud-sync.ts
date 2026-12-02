import { createClient, type SupabaseClient } from "@supabase/supabase-js";

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

// Cloud sync is optional: when the platform keys are present the workspace
// mirrors to Supabase, otherwise everything stays local-only and nothing
// crashes.
export const cloudConfigured = Boolean(url && anonKey);

const client: SupabaseClient | null = cloudConfigured ? createClient(url!, anonKey!) : null;

export async function cloudLoad<T>(key: string): Promise<T | null> {
  if (!client) return null;
  try {
    const { data } = await client
      .from("workspace_state")
      .select("value")
      .eq("key", key)
      .maybeSingle();
    return (data?.value as T) ?? null;
  } catch {
    return null;
  }
}

export async function cloudSave(key: string, value: unknown): Promise<void> {
  if (!client) return;
  try {
    await client
      .from("workspace_state")
      .upsert({ key, value, updated_at: new Date().toISOString() }, { onConflict: "key" });
  } catch {
    // Local storage remains the source of truth when offline.
  }
}
