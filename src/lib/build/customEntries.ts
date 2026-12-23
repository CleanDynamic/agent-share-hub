/* RT-03 Part 6: the maker's own custom entries, saved to their account for reuse.

   Until supabase/migrations/20270104120000_rt03_custom_entries.sql is applied the table is missing: a read answers none, a save
   does nothing, and the pickers leave out their "Yours" group. A missing table is never a failure of the page. Signed out, the
   same. Only the entry's own fields are stored (`customEntryOf`): a name, a link, where it ran, what it was built on. Never a
   key: a pasted config's `env` and `headers` never reach an entry. */

import { useEffect, useState } from "react";

import { currentUserId, db } from "@/lib/social/types";

import { CUSTOM_KINDS, customEntryOf, normalisedName, type CustomEntry, type CustomKind } from "./customEntry";

const MISSING_CODES = new Set(["42P01", "PGRST205", "PGRST200"]);
const isMissing = (error: unknown): boolean => {
  const code = (error as { code?: unknown } | null)?.code;
  return typeof code === "string" && MISSING_CODES.has(code);
};

/** The most entries one read returns, most recently used first. */
export const CUSTOM_ENTRIES_LIMIT = 100;

/** null: not known yet. */
let tableLive: boolean | null = null;
/** The last read, while the page is open: a picker opened again doesn't read again. */
let cached: CustomEntry[] | null = null;

/** For tests: forget what was learned. */
export const forgetCustomEntries = (): void => {
  tableLive = null;
  cached = null;
};

/** Whether the table is known to be there (true), known to be missing (false), or not known yet (null). */
export const customEntriesLive = (): boolean | null => tableLive;

interface Row {
  kind: string;
  name: string;
  fields: unknown;
}

/** The entry a row holds: its fields, with its kind and name from their own columns. */
const entryOfRow = (row: Row): CustomEntry | null => customEntryOf({ ...(typeof row.fields === "object" && row.fields !== null ? row.fields : {}), custom: true, kind: row.kind, name: row.name });

/** The maker's own entries, most recently used first. None when signed out or before the migration. */
export async function readCustomEntries(): Promise<CustomEntry[]> {
  if (tableLive === false) return [];
  if (cached) return cached;
  const me = await currentUserId();
  if (!me) return [];
  const response = await db.from("custom_entries").select("kind, name, fields").eq("user_id", me).order("last_used_at", { ascending: false }).limit(CUSTOM_ENTRIES_LIMIT);
  if (response.error) {
    if (isMissing(response.error)) tableLive = false;
    return [];
  }
  tableLive = true;
  cached = ((response.data ?? []) as Row[]).flatMap((row) => entryOfRow(row) ?? []);
  return cached;
}

/** Save an entry for reuse, or mark one already saved as used now. Before the migration, or signed out: nothing. Never throws. */
export async function saveCustomEntry(raw: CustomEntry): Promise<void> {
  const entry = customEntryOf(raw);
  if (!entry || tableLive === false) return;
  const me = await currentUserId();
  if (!me) return;
  const { custom: _custom, kind, name, ...fields } = entry;
  const now = new Date().toISOString();
  const response = await db
    .from("custom_entries")
    .upsert({ user_id: me, kind, name, normalised_name: normalisedName(name), fields, last_used_at: now }, { onConflict: "user_id,kind,normalised_name" });
  if (response.error) {
    if (isMissing(response.error)) tableLive = false;
    return;
  }
  tableLive = true;
  if (cached) cached = [entry, ...cached.filter((one) => !(one.kind === entry.kind && normalisedName(one.name) === normalisedName(entry.name)))];
}

/** The maker's own entries of these kinds, read once the picker opens. Empty until then, and whenever there are none. */
export function useOwnEntries(kinds: readonly CustomKind[] = CUSTOM_KINDS, open = true): CustomEntry[] {
  const [entries, setEntries] = useState<CustomEntry[]>(() => cached ?? []);
  const key = kinds.join(",");
  useEffect(() => {
    if (!open || tableLive === false) return;
    let live = true;
    void readCustomEntries().then((all) => {
      if (live) setEntries(all);
    });
    return () => {
      live = false;
    };
  }, [open]);
  return entries.filter((entry) => key.split(",").includes(entry.kind));
}

/* ── RT-11 Part 3: names many makers typed, for an admin to review ── */

export interface CustomEntryName {
  kind: CustomKind;
  /** The spelling most of them typed. */
  name: string;
  makers: number;
}

/** The most names one read returns. */
export const CUSTOM_ENTRY_NAMES_LIMIT = 100;

/**
 * The custom entry names three or more makers typed (the view `custom_entry_names`), most makers first. The database answers
 * admins only. null until its migration is applied: the admin page leaves the section out.
 */
export async function readCustomEntryNames(): Promise<CustomEntryName[] | null> {
  const response = await db.from("custom_entry_names").select("kind, name, makers").order("makers", { ascending: false }).order("name").limit(CUSTOM_ENTRY_NAMES_LIMIT);
  if (response.error) {
    if (isMissing(response.error)) return null;
    throw response.error;
  }
  return (response.data ?? []).filter((row): row is CustomEntryName => CUSTOM_KINDS.includes(row.kind) && typeof row.name === "string" && typeof row.makers === "number");
}
