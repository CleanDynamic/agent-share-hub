/* RP-09: "Remove my work from this post", in the menu of any post that carries the reader's own work, whoever wrote it. It takes out every
   piece of theirs in that one post. The database decides again who built what (remove_my_work). */

import { useRepostsLive } from "@/lib/reposts/live";
import { REPOST_COPY } from "@/lib/reposts/copy";
import type { TakeOut } from "@/lib/reposts/types";

import { useReposts } from "./repostsContext";

export interface RemoveMyWork {
  label: string;
  onSelect: () => void;
}

/** The menu's row for a post, or nothing where none of the work in it is the reader's. */
export function useRemoveMyWork(): (postId: string, takeOut: readonly TakeOut[] | undefined) => RemoveMyWork | undefined {
  const reposts = useReposts();
  const live = useRepostsLive();
  return (postId, takeOut) => {
    const me = reposts?.me;
    const positions = live && me ? (takeOut ?? []).flatMap(({ position, by }) => (by.includes(me) ? [position] : [])) : [];
    return reposts && positions.length > 0 ? { label: REPOST_COPY.removeWork.item, onSelect: () => reposts.removeWork({ id: postId, positions }) } : undefined;
  };
}
