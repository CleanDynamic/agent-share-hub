/* CN-09 H30: comments that arrive while a build's page is open. It listens on the realtime channel for the build's comments
   (supabase/migrations/20270109120000_cn09_attention.sql adds `build_comments` to the publication), reads the one that arrived with
   its author, and hands it over once. The reader's own are not handed over: the page adds those itself. Before the migration nothing
   arrives, so the comments read as they did. A comment the reader may not see is not sent, and is not read. */

import { useEffect, useRef } from "react";

import { supabase } from "@/integrations/supabase/client";
import { getComment, type BuildComment } from "@/lib/social";

export function useLiveComments(buildId: string, viewerId: string | null, enabled: boolean, onArrive: (comment: BuildComment) => void): void {
  const arrive = useRef(onArrive);
  arrive.current = onArrive;
  useEffect(() => {
    const client = supabase as unknown as { channel?: typeof supabase.channel };
    if (!enabled || !buildId || typeof client.channel !== "function") return;
    let open = true;
    const heard = new Set<string>();
    const channel = supabase
      .channel(`build-comments-${buildId}-${Math.random().toString(36).slice(2)}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "build_comments", filter: `build_id=eq.${buildId}` }, (payload) => {
        const row = payload.new as { id?: string; author_id?: string; is_hidden?: boolean } | null;
        if (!row?.id || row.is_hidden || row.author_id === viewerId || heard.has(row.id)) return;
        heard.add(row.id);
        void getComment(row.id).then((comment) => {
          if (open && comment) arrive.current(comment);
        }, () => undefined);
      })
      .subscribe();
    return () => {
      open = false;
      void supabase.removeChannel(channel);
    };
  }, [buildId, viewerId, enabled]);
}
