// CN-04: what the reference list asks the server for: people by handle or name, and live builds by the start of their title.

import { supabase } from "@/integrations/supabase/client";

export const REFERENCE_ROWS = 5;

export interface PersonRow {
  id: string;
  username: string;
  display_name: string | null;
  avatar_url: string | null;
}

export interface BuildRow {
  id: string;
  slug: string;
  title: string;
}

/** Words that can stand in a filter: nothing that ends one, quotes one or matches anything. */
const plain = (words: string): string => words.replace(/[%_,()"\\*]/g, " ").replace(/\s+/g, " ").trim();

/** Up to five people whose handle or name holds `query`. */
export async function findPeople(query: string): Promise<PersonRow[]> {
  const words = plain(query);
  if (!words) return [];
  // A handle may hold "_", which `plain` turns into a space; as a filter "_" matches it.
  const handle = query.replace(/[^A-Za-z0-9_]/g, "");
  const { data, error } = await supabase
    .from("profiles")
    .select("id, username, display_name, avatar_url")
    .or(`username.ilike."%${handle}%",display_name.ilike."%${words}%"`)
    .limit(REFERENCE_ROWS);
  if (error) return [];
  return (data ?? []).filter((row): row is PersonRow => Boolean(row.username));
}

/** Up to five live builds whose title starts with one of `phrases`. */
export async function findBuilds(phrases: readonly string[]): Promise<BuildRow[]> {
  const starts = [...new Set(phrases.map(plain).filter(Boolean))];
  if (starts.length === 0) return [];
  const { data, error } = await supabase
    .from("builds")
    .select("id, slug, title")
    .in("status", ["published", "gallery"])
    .or(starts.map((start) => `title.ilike."${start}%"`).join(","))
    .order("published_at", { ascending: false })
    .limit(REFERENCE_ROWS);
  if (error) return [];
  return ((data ?? []) as { id: string; slug: string | null; title: string | null }[]).filter((row): row is BuildRow => Boolean(row.slug && row.title?.trim()));
}
