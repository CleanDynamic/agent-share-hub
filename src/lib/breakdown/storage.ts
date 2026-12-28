/* RE-02: whether breakdowns are saved here yet. Their tables come with 20270116120000_re02_breakdowns.sql, and until that is
   applied nothing that shows a breakdown is drawn, and the builder's AI keeps the same record itself. Once the table is known to
   be missing it isn't asked for again this session. Nothing here throws. */
import { supabase } from "@/integrations/supabase/client";
import { isMissingTable } from "@/lib/build/sources";

interface BreakdownTable {
  from: (table: string) => { select: (columns: string) => { limit: (n: number) => PromiseLike<{ error: unknown }> } };
}

let live: boolean | null = null;

/** True once the breakdown tables exist. A read that failed for any other reason says false and is asked again next time. */
export async function breakdownLive(): Promise<boolean> {
  if (live !== null) return live;
  try {
    const { error } = await (supabase as unknown as BreakdownTable).from("breakdowns").select("id").limit(1);
    if (!error) return (live = true);
    if (isMissingTable(error)) return (live = false);
  } catch {
    // Not known. Asked again.
  }
  return false;
}

/** For tests. */
export const forgetBreakdownLive = (): void => {
  live = null;
};
