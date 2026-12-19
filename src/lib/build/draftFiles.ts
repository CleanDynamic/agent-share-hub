/* MC-06 follow-up: files a connected tool uploaded for a draft stay in the private draft-files bucket
   (`public.draft_files`, 20261227120000_mc06_composed_drafts.sql). Readers of a posted build cannot open them, so Post
   stops while a build still has any, and says which. Moving them into the build's own media is MC-14's.

   THE TABLE IS NEWER THAN THE GENERATED TYPES. Until the migration is applied it does not exist, no build has such a
   file, and Post goes ahead as before. */

import { supabase } from "@/integrations/supabase/client";
import { isMissingTable } from "./sources";

type Answer<T> = PromiseLike<{ data: T | null; error: unknown }>;

/** The slice of the client this read uses: narrow, so a test can stand in for it. */
export interface DraftFilesClient {
  from: (table: string) => {
    select: (columns: string) => {
      eq: (column: string, value: string) => {
        eq: (column: string, value: string) => { order: (column: string, options: { ascending: boolean }) => Answer<Array<{ name: string }>> };
      };
    };
  };
}

const db = (): DraftFilesClient => supabase as unknown as DraftFilesClient;

/** The names of the files this build still holds in private draft storage, oldest first. Empty until MC-06 is applied. */
export async function filesStillPrivate(buildId: string, client: DraftFilesClient = db()): Promise<string[]> {
  const { data, error } = await client
    .from("draft_files")
    .select("name")
    .eq("build_id", buildId)
    .eq("state", "checked")
    .order("created_at", { ascending: true });
  if (error) {
    if (isMissingTable(error)) return [];
    // eslint-disable-next-line no-console -- a deliberate, structured log: a code only, never a name
    console.error("[Post] draft_files read failed", { code: (error as { code?: unknown } | null)?.code ?? null });
    throw new Error(CHECK_FAILED);
  }
  return (data ?? []).map((row) => row.name);
}

/** What Post says when it could not read the build's files. */
export const CHECK_FAILED = "Could not check this build's files. Try posting again.";

/** One line naming the files to move before Post. The names are the builder's own, shown as text. */
export function privateFilesLine(names: string[]): string {
  const shown = names.slice(0, 3).join(", ");
  const more = names.length > 3 ? ` and ${names.length - 3} more` : "";
  const noun = names.length === 1 ? "This file is" : "These files are";
  return `${noun} still private to the draft and must be moved into the build before you post it: ${shown}${more}.`;
}

/** Throws the line above when the build still holds private files. */
export async function refusePrivateFiles(buildId: string, client?: DraftFilesClient): Promise<void> {
  const names = await filesStillPrivate(buildId, client);
  if (names.length > 0) throw new Error(privateFilesLine(names));
}
