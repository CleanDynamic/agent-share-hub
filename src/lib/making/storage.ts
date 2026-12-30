/* RE-12: whether what someone is making is kept here yet. Its tables come with 20270120120000_re12_makings.sql, and until that is
   applied Library has no list of them and a build is followed in this browser only. Once the table is known to be missing it isn't
   asked for again this session. Nothing here throws. */
import { supabase } from "@/integrations/supabase/client";
import { isMissingTable } from "@/lib/build/sources";

interface MakingTable {
  from: (table: string) => { select: (columns: string) => { limit: (n: number) => PromiseLike<{ error: unknown }> } };
}

let live: boolean | null = null;

/** True once the table exists. A read that failed for any other reason says false and is asked again next time. */
export async function makingLive(): Promise<boolean> {
  if (live !== null) return live;
  try {
    const { error } = await (supabase as unknown as MakingTable).from("makings").select("id").limit(1);
    if (!error) return (live = true);
    if (isMissingTable(error)) return (live = false);
  } catch {
    // Not known. Asked again.
  }
  return false;
}

/** For tests. */
export const forgetMakingLive = (): void => {
  live = null;
};
