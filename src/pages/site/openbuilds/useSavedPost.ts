// RP-04: Save on one post's own page, as a post's row in Home has it: it keeps the post in the reader's Library, and nobody else sees it.
import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { SAVE_FAILED } from "@/lib/copy/copy";
import { reportError } from "@/lib/errors/report";
import { saveItem, savedPostIds, unsaveItem } from "@/lib/library/savedItems";

export function useSavedPost(postId: string | null, viewerId: string | null, onSignedOut: () => void): { saved: boolean; onSave: () => void } {
  const queryClient = useQueryClient();
  const { data } = useQuery({ queryKey: ["library", "savedPostIds", viewerId, postId], queryFn: () => savedPostIds([postId as string]), enabled: viewerId !== null && postId !== null, staleTime: 60_000 });
  /** What was pressed, until the database has it. */
  const [pressed, setPressed] = useState<boolean | null>(null);
  const saved = pressed ?? (postId !== null && data?.has(postId) === true);
  const save = async () => {
    if (!viewerId) return onSignedOut();
    if (!postId) return;
    const on = !saved;
    setPressed(on);
    try {
      const row = data?.get(postId);
      if (on) await saveItem({ kind: "post", ref: postId });
      else if (row) await unsaveItem(row);
      await queryClient.invalidateQueries({ queryKey: ["library"] });
    } catch (error) {
      reportError(error, { source: "openbuilds", context: on ? "saveItem" : "unsaveItem" });
      toast.error(SAVE_FAILED);
    } finally {
      setPressed(null);
    }
  };
  return { saved, onSave: () => void save() };
}
