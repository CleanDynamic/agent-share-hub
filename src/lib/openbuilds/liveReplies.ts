// CM-09 Part 4: new replies never move an open post. A reply that arrives while it is open is counted, and the page shows "New
// replies" above the box; the reader brings them in when they choose.
//
// It listens on the realtime channel for replies under the post (supabase/migrations/20261218120000_cm09_follow.sql adds
// `openbuild_posts` to the publication). Before that migration is applied nothing arrives, so nothing is shown: the post reads as it
// does, without moving. The reader's own replies are not counted (the page adds those itself).

import { useEffect, useState } from "react";

import { supabase } from "@/integrations/supabase/client";

export const LIVE_REPLIES_COPY = { notice: "New replies" } as const;

/** How many replies by other people arrived since the post was drawn, and a way to say they were shown. */
export function useNewReplies(rootId: string, viewerId: string | null): { count: number; seen: () => void } {
  const [ids, setIds] = useState<readonly string[]>([]);
  useEffect(() => {
    setIds([]);
    const client = supabase as unknown as { channel?: typeof supabase.channel; removeChannel?: typeof supabase.removeChannel };
    if (!rootId || typeof client.channel !== "function") return;
    const channel = supabase
      .channel(`post-replies-${rootId}-${Math.random().toString(36).slice(2)}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "openbuild_posts", filter: `root_id=eq.${rootId}` }, (payload) => {
        const row = payload.new as { id?: string; parent_id?: string | null; author_id?: string; hidden_by?: string | null; thread_position?: number | null } | null;
        // RP-06: a post its writer adds to their thread is not a reply.
        if (!row?.id || !row.parent_id || row.thread_position || row.hidden_by || row.author_id === viewerId) return;
        setIds((was) => (was.includes(row.id as string) ? was : [...was, row.id as string]));
      })
      .subscribe();
    return () => {
      void supabase.removeChannel(channel);
    };
  }, [rootId, viewerId]);
  return { count: ids.length, seen: () => setIds([]) };
}
